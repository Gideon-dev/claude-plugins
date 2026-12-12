import type {
  Ask,
  AskStatus,
  CheckEvidence,
  CheckTarget,
  Module,
  ModuleStatus,
  Verdict,
} from './types';

/*
 * What a recorded result means against today's data. Everything here is
 * derived on each render, so a verdict or a warning cannot go stale: change
 * an ask's status and its check's verdict changes with it.
 *
 * No Playwright here. The smoke layer writes CheckEvidence; this reads it.
 */

export function checkId(target: CheckTarget): string {
  return target.kind === 'ask'
    ? `ask-${target.ask}`
    : `module-${target.app}-${target.module}`;
}

/** What an ask's probe result means for the ask's status. */
export function askVerdict(
  status: AskStatus,
  outcome: CheckEvidence['outcome'],
): Verdict {
  const passed = outcome === 'passed';
  if (status === 'open') return passed ? 'silent-fix' : 'agrees';
  if (status === 'claimed') return passed ? 'claim-confirmed' : 'claim-not-met';
  return passed ? 'agrees' : 'regression';
}

/**
 * Whether only `check` items hold a module back: no linked ask is open or
 * claimed, and every pending item is a check. Only then can a passing smoke
 * promote it, the same test as the lag rule in the report.
 */
export function onlyChecksHold(
  module: Module,
  askStatus: (id: string) => AskStatus | undefined,
): boolean {
  const asksHold = (module.asks ?? []).some((id) => {
    const status = askStatus(id);
    return status !== undefined && status !== 'fixed';
  });
  const othersPending = (module.pending ?? []).some(
    (item) => item.owner !== 'check',
  );
  return !asksHold && !othersPending;
}

/**
 * What a module's smoke result means; null when nothing is expected. A
 * partly connected module's pass is `promote` only when nothing but check
 * items holds it back; while an ask or other work does, it `agrees`.
 */
export function moduleVerdict(
  status: ModuleStatus,
  outcome: CheckEvidence['outcome'],
  promotable = true,
): Verdict | null {
  const passed = outcome === 'passed';
  if (status === 'connected') return passed ? 'agrees' : 'regression';
  if (status === 'partial') return passed && promotable ? 'promote' : 'agrees';
  return null;
}

/** The result contradicts the status: something broke or changed unannounced. */
export function isDisagreement(verdict: Verdict | null): boolean {
  return verdict === 'regression' || verdict === 'silent-fix';
}

/**
 * The backend says it fixed this and the check still fails on test: the
 * fix has not been deployed there. Nobody on this side can act until it is,
 * so it is shown as waiting, not as an alarm.
 */
export function isWaitingForFix(verdict: Verdict | null): boolean {
  return verdict === 'claim-not-met';
}

/** Someone should act now: fix a break, or update a status. */
export function isActionable(verdict: Verdict | null): boolean {
  return (
    isDisagreement(verdict) ||
    verdict === 'claim-confirmed' ||
    verdict === 'promote'
  );
}

/**
 * Where a tested item stands, in one word. Every check is exactly one of
 * these, so counts of them add up:
 *
 * - `needs-action`: the result calls for a status change or a fix
 * - `waiting`: a claimed fix is not on the test backend yet
 * - `passing`: it passes, as the status says
 * - `failing`: it fails, as the status says (an open ask still broken, a
 *   partly connected screen still held back). Expected, not an alarm.
 */
export type TestState = 'needs-action' | 'waiting' | 'passing' | 'failing';

export function testState(
  check: Pick<CheckEvidence, 'outcome'> & { verdict: Verdict | null },
): TestState {
  if (isActionable(check.verdict)) return 'needs-action';
  if (isWaitingForFix(check.verdict)) return 'waiting';
  return check.outcome === 'passed' ? 'passing' : 'failing';
}

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const ENDPOINT = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s+(\/\S*)$/i;

/** `/users/:id`, `/users/{id}` and `/users/[id]` all match `/users/42`. */
function pathPattern(path: string): RegExp {
  const source = path
    .split('/')
    .map((segment) =>
      /^(:.+|\{.+\}|\[.+\])$/.test(segment)
        ? '[^/]+'
        : segment.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    )
    .join('/');
  // Tolerate a base path in front (`/v1`, `/api`) and a trailing slash.
  return new RegExp(`${source}/?$`);
}

function hitsEndpoint(
  evidence: CheckEvidence,
  endpoints: ReadonlyArray<string>,
): boolean | null {
  const named = endpoints.flatMap((entry) => {
    const match = ENDPOINT.exec(entry.trim());
    return match?.[1] && match[2]
      ? [{ method: match[1].toUpperCase(), pattern: pathPattern(match[2]) }]
      : [];
  });
  if (named.length === 0) return null; // Only SDK names: nothing to compare.
  return evidence.requests.some((request) =>
    named.some(
      (endpoint) =>
        endpoint.method === request.method.toUpperCase() &&
        endpoint.pattern.test(request.path),
    ),
  );
}

/**
 * The derived critique of one check: what its record shows is weak, odd or
 * missing. Declared gaps are the author's; these are the ones the record
 * itself gives away.
 */
export function warningsOf(
  evidence: CheckEvidence,
  context: { ask?: Ask; module?: Module },
): string[] {
  const warnings: string[] = [];
  const { ask } = context;

  if (evidence.gaps.length === 0) {
    warnings.push(
      'No gaps declared. Every check leaves something unproven; say what.',
    );
  }
  if (evidence.strength === 'reachable') {
    warnings.push(
      'Only the status code is checked, not what comes back. Check a field or value the screen needs, so a pass shows the data is right.',
    );
  }
  if (evidence.retries > 0) {
    warnings.push(
      `Needed ${evidence.retries} ${evidence.retries === 1 ? 'retry' : 'retries'}: flaky, or the test backend was slow.`,
    );
  }
  if (evidence.requests.length === 0) {
    warnings.push('No request was recorded, so there is no repro to show.');
  }
  if (ask) {
    if (hitsEndpoint(evidence, ask.where) === false) {
      warnings.push(
        'No request matches an endpoint in the ask’s "where". It may be testing something else.',
      );
    }
    if (evidence.outcome === 'failed' && ask.kind !== 'security') {
      const denied = evidence.requests.find(
        (request) => request.status === 401 || request.status === 403,
      );
      if (denied) {
        warnings.push(
          `A request came back ${denied.status}. The probe may be failing at sign-in, not on the fault the ask describes.`,
        );
      }
    }
  }
  if (
    evidence.outcome === 'failed' &&
    /ECONNREFUSED|ENOTFOUND|ETIMEDOUT|timed? ?out|net::ERR_/i.test(
      evidence.failure ?? '',
    )
  ) {
    warnings.push(
      'It could not reach the server. This says nothing about the status; run it again.',
    );
  }
  const mutates = evidence.requests.some((request) =>
    MUTATING.has(request.method.toUpperCase()),
  );
  // A refused write changed nothing, so it needs no clean-up.
  const changed = evidence.requests.some(
    (request) =>
      MUTATING.has(request.method.toUpperCase()) && request.status < 400,
  );
  const cleans = evidence.steps.some((step) =>
    /clean ?up|restore|revert|put back|delete the/i.test(step.title),
  );
  if (changed && !cleans) {
    warnings.push(
      'It changes data and has no clean-up step. Repeated runs may leave the test backend dirty.',
    );
  }
  if (
    evidence.strength === 'behaviour' &&
    evidence.target.kind === 'ask' &&
    !mutates &&
    evidence.requests.length < 2
  ) {
    warnings.push(
      'Declared as "behaviour", but one read request cannot confirm a result. "Data" may be the honest level.',
    );
  }
  return warnings;
}

/** Whole days between two YYYY-MM-DD dates. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Evidence older than this is shown as ageing on the page. */
export const STALE_AFTER_DAYS = 14;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * The entries of a `smoke/.last-run.json`, or none when the file is absent,
 * old or malformed. Never throws: a broken run file must not break the page.
 */
export function parseRun(raw: unknown): CheckEvidence[] {
  const entries = isRecord(raw) ? raw.entries : raw;
  if (!Array.isArray(entries)) return [];
  return entries.filter(
    (entry): entry is CheckEvidence =>
      isRecord(entry) &&
      typeof entry.id === 'string' &&
      isRecord(entry.target) &&
      (entry.outcome === 'passed' || entry.outcome === 'failed') &&
      typeof entry.date === 'string' &&
      Array.isArray(entry.steps) &&
      Array.isArray(entry.requests) &&
      Array.isArray(entry.gaps),
  );
}
