import {
  type APIRequestContext,
  type Browser,
  type Page,
  type TestInfo,
  test,
} from '@playwright/test';

import { APP_DOWN } from './app-down';
import { APPS } from '../src/report';
import { ASKS } from '../src/data/asks';
import {
  askVerdict,
  checkId,
  moduleVerdict,
  onlyChecksHold,
} from '../src/evidence';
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
 *   app not running    skipped, with the reason; nothing is recorded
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

type Step = <Value>(
  title: string,
  body: () => Promise<Value>,
) => Promise<Value>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

const reachable = new Map<string, Promise<boolean>>();

/** Connection errors that mean nothing is listening at the address. */
const NOT_LISTENING = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'EADDRNOTAVAIL',
]);

function notListening(error: unknown): boolean {
  const cause =
    error instanceof Error && isRecord(error.cause) ? error.cause : {};
  return typeof cause.code === 'string' && NOT_LISTENING.has(cause.code);
}

/**
 * Whether the app is running at its address. Any HTTP answer counts, even
 * an error page, and so does a slow one (a dev server compiling): only a
 * refused connection means the app is not running. Asked once per app per
 * worker.
 */
function isUp(baseURL: string): Promise<boolean> {
  let answer = reachable.get(baseURL);
  if (!answer) {
    answer = fetch(baseURL, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    }).then(
      () => true,
      (error: unknown) => !notListening(error),
    );
    reachable.set(baseURL, answer);
  }
  return answer;
}

/** Call inside a criterion when it cannot be tried; the reason is shown. */
export class NotTried extends Error {}

/**
 * One item of the ask's `accept` checklist. `text` must match the item word
 * for word. The body returns a short note on what it found ("682 of 715
 * served"), throws (an `expect` failing) when the item is not met, or throws
 * `NotTried` when there is nothing to try it on. Either way the probe goes
 * on to the next item, and fails at the end if any item was not met.
 */
type Criterion = (
  text: string,
  body: () => Promise<string | void>,
) => Promise<void>;

export interface ProbeContext {
  /** Playwright's request context; every call is recorded. */
  request: APIRequestContext;
  /** A named step, shown on the page with its outcome. */
  step: Step;
  /** One `accept` item, marked met or not met on the page. */
  criterion: Criterion;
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
  return (
    text
      // oxlint-disable-next-line no-control-regex -- strips terminal colour codes
      .replaceAll(/\u001b\[[0-9;]*m/g, '')
      .replaceAll(/Bearer\s+\S+/gi, 'Bearer [redacted]')
      .replaceAll(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[redacted]')
      .replaceAll(/[A-Za-z0-9+/_-]{32,}={0,2}/g, '[redacted]')
      .replaceAll(/\s+/g, ' ')
      .trim()
      .slice(0, 280)
  );
}

const RECORD_ID =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** A segment after one of these is a code (invite, reset, setup): never recorded. */
const AFTER_CODE_WORD =
  /\/(accept|view|join|verify|reset|redeem|claim|setup)\/[^/]+/gi;
/** A long mixed-case segment with a digit reads as a code or key, not a word. */
const CODE_LIKE = /\/(?=[\w-]*\d)(?=[\w-]*[A-Z])[\w-]{10,}(?=\/|$)/g;

/**
 * The path only, with record ids and codes left out: ids are the test
 * backend's data, and a code (an invite, a reset link) may still work.
 */
function pathOf(url: string): string {
  let path: string;
  try {
    path = new URL(url).pathname;
  } catch {
    path = url.split('?')[0] ?? url;
  }
  return path
    .replaceAll(RECORD_ID, '{id}')
    .replaceAll(AFTER_CODE_WORD, '/$1/{code}')
    .replaceAll(CODE_LIKE, '/{code}');
}

const HTTP_METHODS = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'fetch',
]);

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
        !HTTP_METHODS.has(property) ||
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
    if (type !== 'fetch' && type !== 'xhr') return;
    // The dev server's own calls are not the screen's.
    if (new URL(response.url()).pathname.startsWith('/__nextjs')) return;
    // Writes are what the check did, so they are kept past the cap on reads.
    const isRead = response.request().method() === 'GET';
    if (requests.length >= MAX_REQUESTS * (isRead ? 1 : 2)) return;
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
  body: (
    step: Step,
    requests: CheckRequest[],
    steps: CheckStep[],
  ) => Promise<void>,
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
    await body(step, requests, steps);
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
  if (verdict)
    testInfo.annotations.push({ type: 'verdict', description: verdict });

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

  test(
    `ask ${askId}: ${ask.title}`,
    { tag: '@probe' },
    async ({ request }, testInfo) => {
      await run(
        testInfo,
        {
          target: { kind: 'ask', ask: askId },
          meta,
          statusAtRun: ask.status,
          verdictOf: (outcome) => askVerdict(ask.status, outcome),
          title: ask.title,
        },
        async (step, requests, steps) => {
          const unmet: string[] = [];
          const criterion: Criterion = async (text, criterionBody) => {
            if (!ask.accept?.includes(text)) {
              throw new Error(
                `probeAsk: "${text}" is not an \`accept\` item of "${askId}"; word it the same as in asks.ts.`,
              );
            }
            try {
              const note = await test.step(text, criterionBody);
              steps.push({
                title: text,
                outcome: 'passed',
                ...(note ? { note: clean(note) } : {}),
              });
            } catch (error) {
              const skipped = error instanceof NotTried;
              steps.push({
                title: text,
                outcome: skipped ? 'skipped' : 'failed',
                note: clean(error),
              });
              if (!skipped) unmet.push(text);
            }
          };
          await body({
            request: recording(request, requests),
            step,
            criterion,
            ask,
          });
          if (unmet.length) {
            throw new Error(
              `${unmet.length} of ${ask.accept?.length ?? 0} checklist items not met: ${unmet.join('; ')}`,
            );
          }
        },
      );
    },
  );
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

  test(
    `module ${appId}/${moduleId}: ${entry.name}`,
    { tag: '@smoke' },
    async ({ page, baseURL }, testInfo) => {
      test.skip(
        entry.status !== 'connected' && entry.status !== 'partial',
        `"${entry.status}" modules are not wired; nothing to check yet.`,
      );
      // An app that isn't running says nothing about its screens: the check
      // is skipped, not failed, and the reporter forgets any earlier
      // unrecorded result for it.
      if (baseURL && !(await isUp(baseURL))) {
        testInfo.annotations.push({
          type: APP_DOWN,
          description: checkId({
            kind: 'module',
            app: appId,
            module: moduleId,
          }),
        });
        test.skip(
          true,
          `${APPS[appId].name} is not running at ${baseURL}; start it to run this check.`,
        );
      }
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
    },
  );
}

/* ------------------------------------------------------------------ */
/* Sign-in: what smoke/sign-in.ts is given for each app.               */
/* ------------------------------------------------------------------ */

/** The app id as it appears in smoke/.env keys: capitals, `-` as `_`. */
function envId(id: AppId): string {
  return id.toUpperCase().replaceAll('-', '_');
}

/** Where an app runs: INTEGRATION_STATUS_APP_URL_<APP>, else localhost on its port. */
export function appBaseURL(id: AppId): string {
  return (
    process.env[`INTEGRATION_STATUS_APP_URL_${envId(id)}`] ??
    `http://localhost:${APPS[id].port}`
  );
}

/** INTEGRATION_STATUS_<APP>_<name> from smoke/.env, e.g. `EMAIL`. */
export function credentialOf(id: AppId, name: string): string | undefined {
  return process.env[`INTEGRATION_STATUS_${envId(id)}_${name}`];
}

/** Where an app's signed-in browser state is saved (gitignored). */
export function statePath(id: AppId): string {
  return `smoke/.auth/${id}.json`;
}

/** What smoke/sign-in.ts gets for each app. */
export interface SignInContext {
  browser: Browser;
  id: AppId;
  /** Where the app runs. */
  baseURL: string;
  /** Save the signed-in state here: `context.storageState({ path: statePath })`. */
  statePath: string;
  /** INTEGRATION_STATUS_<APP>_<name> from smoke/.env: `credential('EMAIL')`. */
  credential: (name: string) => string | undefined;
}

export { expect } from '@playwright/test';
