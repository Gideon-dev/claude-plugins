import {
  type APIRequestContext,
  type Page,
  type TestInfo,
  test,
} from '@playwright/test';
import { ASKS } from '../src/data/asks';
import {
  askVerdict,
  checkId,
  moduleVerdict,
  onlyChecksHold,
} from '../src/evidence';
import { APPS } from '../src/report';
import type {
  AppId,
  Ask,
  CheckEvidence,
  CheckRequest,
  CheckStep,
  CheckTarget,
  Module,
  Strength,
  Verdict,
} from '../src/types';

/*
 * The two ways to write a check. Each points at the data by id; the entry's
 * status sets what is expected, so the same check means different things as
 * the status moves:
 *
 *   ask open      the probe is expected to fail; a pass is a fix nobody
 *                 announced, and the run goes red to say so
 *   ask claimed   reported either way; a pass is the evidence to mark it fixed
 *   ask fixed     must pass; a failure is a regression
 *   module connected   must pass; a failure is a regression
 *   module partial     reported either way; a pass is the evidence to promote
 *                      once no open or claimed ask or other work holds it
 *   module otherwise   skipped
 *
 * A check never edits the data. It records what happened (method, path and
 * status of each request, each step's outcome, the assertion message) as an
 * attachment the reporter collects. Headers and bodies are never recorded.
 */

export interface CheckMeta {
  /** What a pass proves, in one sentence. */
  intent: string;
  /** What a pass does not prove. Be honest; an empty list is flagged. */
  gaps: ReadonlyArray<string>;
  /** `reachable` (it responds), `data` (real data asserted), `behaviour` (action done and confirmed). */
  strength: Strength;
}

type Step = <Value>(title: string, body: () => Promise<Value>) => Promise<Value>;

export interface ProbeContext {
  /** Playwright's request context; every call is recorded. */
  request: APIRequestContext;
  /** A named step, shown on the page with its outcome. */
  step: Step;
  ask: Ask;
}

export interface SmokeContext {
  page: Page;
  step: Step;
  module: Module;
}

/** What the reporter reads from each test. */
export type CheckRecord = Pick<
  CheckEvidence,
  | 'id'
  | 'target'
  | 'intent'
  | 'gaps'
  | 'strength'
  | 'steps'
  | 'requests'
  | 'statusAtRun'
  | 'outcome'
  | 'failure'
>;

export const ATTACHMENT = 'integration-status';

const MAX_REQUESTS = 25;

/** The assertion message without colour codes, long values or secrets. */
function clean(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text
    .replaceAll(/\u001b\[[0-9;]*m/g, '')
    .replaceAll(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replaceAll(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[redacted]')
    .replaceAll(/[A-Za-z0-9+/_-]{32,}={0,2}/g, '[redacted]')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .slice(0, 280);
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url.split('?')[0] ?? url;
  }
}

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'fetch'];

/** The same request context, noting method, path and status of each call. */
function recording(
  request: APIRequestContext,
  requests: CheckRequest[],
): APIRequestContext {
  return new Proxy(request, {
    get(target, property, receiver) {
      const value: unknown = Reflect.get(target, property, receiver);
      if (
        typeof property !== 'string' ||
        !HTTP_METHODS.includes(property) ||
        typeof value !== 'function'
      ) {
        return typeof value === 'function' ? value.bind(target) : value;
      }
      return async (...args: unknown[]) => {
        const response = await Reflect.apply(value, target, args);
        if (requests.length < MAX_REQUESTS) {
          const options = (args[1] ?? {}) as { method?: string };
          requests.push({
            method: (property === 'fetch'
              ? (options.method ?? 'GET')
              : property
            ).toUpperCase(),
            path: pathOf(response.url()),
            status: response.status(),
          });
        }
        return response;
      };
    },
  });
}

/** Notes the page's fetch/XHR calls (what the browser sees, not the BFF's). */
function watch(page: Page, requests: CheckRequest[]): void {
  page.on('response', (response) => {
    const type = response.request().resourceType();
    if ((type !== 'fetch' && type !== 'xhr') || requests.length >= MAX_REQUESTS) {
      return;
    }
    requests.push({
      method: response.request().method(),
      path: pathOf(response.url()),
      status: response.status(),
    });
  });
}

async function run(
  testInfo: TestInfo,
  check: {
    target: CheckTarget;
    meta: CheckMeta;
    statusAtRun: string;
    verdictOf: (outcome: CheckEvidence['outcome']) => Verdict | null;
    title: string;
  },
  body: (step: Step, requests: CheckRequest[]) => Promise<void>,
): Promise<void> {
  const steps: CheckStep[] = [];
  const requests: CheckRequest[] = [];
  const step: Step = async (title, stepBody) => {
    try {
      const value = await test.step(title, stepBody);
      steps.push({ title, outcome: 'passed' });
      return value;
    } catch (error) {
      steps.push({ title, outcome: 'failed' });
      throw error;
    }
  };

  let thrown: unknown;
  let failed = false;
  try {
    await body(step, requests);
  } catch (error) {
    thrown = error;
    failed = true;
  }
  const outcome = failed ? 'failed' : 'passed';
  const verdict = check.verdictOf(outcome);

  const record: CheckRecord = {
    id: checkId(check.target),
    target: check.target,
    intent: check.meta.intent,
    gaps: check.meta.gaps,
    strength: check.meta.strength,
    steps,
    requests,
    statusAtRun: check.statusAtRun,
    outcome,
    ...(failed ? { failure: clean(thrown) } : {}),
  };
  await testInfo.attach(ATTACHMENT, {
    body: JSON.stringify(record),
    contentType: 'application/json',
  });
  if (verdict) testInfo.annotations.push({ type: 'verdict', description: verdict });

  // Only a contradiction turns the run red.
  if (verdict === 'regression') throw thrown;
  if (verdict === 'silent-fix') {
    throw new Error(
      `Fixed without notice: "${check.title}" is still open in the data, but its probe passes. Mark the ask fixed (or claimed) and unblock its modules.`,
    );
  }
}

/**
 * A check for one ask: assert the behaviour the ask asks for. Write it when
 * the ask is logged; it is the repro, kept.
 *
 *   probeAsk('profile-update-500', {
 *     intent: '`PATCH /api/users/me` accepts a body without `phone`.',
 *     gaps: ['Only `firstName` is tried.'],
 *     strength: 'behaviour',
 *   }, async ({ request, step }) => { … });
 */
export function probeAsk(
  askId: string,
  meta: CheckMeta,
  body: (context: ProbeContext) => Promise<void>,
): void {
  const ask = ASKS.find((candidate) => candidate.id === askId);
  if (!ask) throw new Error(`probeAsk: no ask "${askId}" in src/data/asks.ts`);

  test(`ask ${askId}: ${ask.title}`, { tag: '@probe' }, async ({ request }, testInfo) => {
    await run(
      testInfo,
      {
        target: { kind: 'ask', ask: askId },
        meta,
        statusAtRun: ask.status,
        verdictOf: (outcome) => askVerdict(ask.status, outcome),
        title: ask.title,
      },
      (step, requests) =>
        body({ request: recording(request, requests), step, ask }),
    );
  });
}

/**
 * A check for one wired screen: open it as a person would and assert that
 * real data from the backend is on it. Keep it read-only where you can.
 *
 *   smokeModule('learner', 'profile', {
 *     intent: 'The profile form shows the signed-in person’s name and email.',
 *     gaps: ['Does not submit the form.'],
 *     strength: 'data',
 *   }, async ({ page, step }) => { … });
 */
export function smokeModule(
  appId: AppId,
  moduleId: string,
  meta: CheckMeta,
  body: (context: SmokeContext) => Promise<void>,
): void {
  const entry = APPS[appId].modules.find(
    (candidate) => candidate.id === moduleId,
  );
  if (!entry) {
    throw new Error(
      `smokeModule: no module "${moduleId}" in src/data/${appId}.ts`,
    );
  }

  test(`module ${appId}/${moduleId}: ${entry.name}`, { tag: '@smoke' }, async ({ page }, testInfo) => {
    test.skip(
      entry.status !== 'connected' && entry.status !== 'partial',
      `"${entry.status}" modules are not wired; nothing to check yet.`,
    );
    await run(
      testInfo,
      {
        target: { kind: 'module', app: appId, module: moduleId },
        meta,
        statusAtRun: entry.status,
        verdictOf: (outcome) =>
          moduleVerdict(
            entry.status,
            outcome,
            onlyChecksHold(
              entry,
              (id) => ASKS.find((ask) => ask.id === id)?.status,
            ),
          ),
        title: entry.name,
      },
      (step, requests) => {
        watch(page, requests);
        return body({ page, step, module: entry });
      },
    );
  });
}

export { expect } from '@playwright/test';
