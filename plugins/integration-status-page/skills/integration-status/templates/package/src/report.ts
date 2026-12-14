import { APPS, UPDATED } from './data/apps';
import { ASKS } from './data/asks';
import { EVIDENCE } from './data/evidence';
import {
  askVerdict,
  checkId,
  isActionable,
  moduleVerdict,
  onlyChecksHold,
  type TestState,
  testState,
  warningsOf,
} from './evidence';
import { VERDICT_INFO } from './labels';
import {
  APP_IDS,
  ASK_PRIORITIES,
  type AppId,
  type AppReport,
  type AppStatus,
  type Ask,
  type AskLink,
  type CheckEvidence,
  type CheckReport,
  type Criterion,
  type Module,
  type ModuleStatus,
  type ReportAsk,
  type ReportModule,
  type RunChange,
  WAITING_ON,
  type WaitingOn,
} from './types';

/** The repo keeps its apps and the last-updated date in src/data/apps.ts. */
export { APPS, UPDATED };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function askOf(id: string): Ask | undefined {
  return ASKS.find((ask) => ask.id === id);
}

/** The asks a module links that are not fixed yet. */
function unfixedAsks(entry: Module): Ask[] {
  return (entry.asks ?? []).flatMap((id) => {
    const ask = askOf(id);
    return ask && ask.status !== 'fixed' ? [ask] : [];
  });
}

function inOrder(set: ReadonlySet<WaitingOn>): WaitingOn[] {
  return WAITING_ON.filter((who) => set.has(who));
}

/**
 * Who has the next move on a module: the audience of each open ask, `check`
 * for each claimed ask and check item, `frontend` for each frontend item and
 * for a screen that is ready to wire, `backend` when there is no endpoint.
 */
export function waitingOnModule(entry: Module): WaitingOn[] {
  const who = new Set<WaitingOn>();
  for (const ask of unfixedAsks(entry)) {
    who.add(ask.status === 'claimed' ? 'check' : ask.audience);
  }
  for (const item of entry.pending ?? []) who.add(item.owner);
  if (entry.status === 'ready') who.add('frontend');
  if (entry.status === 'no-backend') who.add('backend');
  return inOrder(who);
}

export function waitingOnAsk(ask: Ask): WaitingOn[] {
  if (ask.status === 'fixed') return [];
  return [ask.status === 'claimed' ? 'check' : ask.audience];
}

function recordedFor(id: string): CheckEvidence | undefined {
  return EVIDENCE.find((entry) => entry.id === id);
}

/**
 * Everything wrong with the data, as sentences. Empty when it is sound.
 *
 * Typos (a repeated id, a link to an unknown ask, a malformed date) and
 * statuses that have fallen behind their own reasons: a partly connected
 * module nothing holds back, a blocked module with no ask left, a claimed
 * ask whose recorded probe already passes. These read committed data only,
 * so they can fail lint without depending on the test backend.
 */
export function problems(): string[] {
  const found: string[] = [];
  const askIds = new Set<string>();

  for (const ask of ASKS) {
    if (askIds.has(ask.id)) found.push(`Duplicate ask id "${ask.id}".`);
    askIds.add(ask.id);
    for (const [field, value] of [
      ['logged', ask.logged],
      ['claimed', ask.claimed],
      ['fixed', ask.fixed],
    ] as const) {
      if (value !== undefined && !DATE.test(value)) {
        found.push(`Ask "${ask.id}": ${field} "${value}" is not YYYY-MM-DD.`);
      }
    }
    if (ask.status === 'fixed' && !ask.fixed) {
      found.push(`Ask "${ask.id}" is fixed but has no \`fixed\` date.`);
    }
    if (ask.status === 'claimed' && !ask.claimed) {
      found.push(`Ask "${ask.id}" is claimed but has no \`claimed\` date.`);
    }
    if (ask.status === 'open' && ask.fixed) {
      found.push(`Ask "${ask.id}" is open but has a \`fixed\` date.`);
    }
    for (const event of ask.history ?? []) {
      if (!DATE.test(event.date)) {
        found.push(
          `Ask "${ask.id}": history date "${event.date}" is not YYYY-MM-DD.`,
        );
      }
    }
    const dates = (ask.history ?? []).map((event) => event.date);
    if (
      dates.some(
        (date, index) => index > 0 && date > (dates[index - 1] ?? date),
      )
    ) {
      found.push(`Ask "${ask.id}": history is not newest first.`);
    }
    for (const id of ask.dependsOn ?? []) {
      if (id === ask.id) found.push(`Ask "${ask.id}" depends on itself.`);
      else if (!askOf(id)) {
        found.push(`Ask "${ask.id}" depends on unknown ask "${id}".`);
      }
    }
    if (new Set(ask.accept ?? []).size !== (ask.accept ?? []).length) {
      found.push(`Ask "${ask.id}" repeats an \`accept\` item.`);
    }
    const proof = recordedFor(checkId({ kind: 'ask', ask: ask.id }));
    if (ask.status === 'claimed' && proof?.outcome === 'passed') {
      found.push(
        `Ask "${ask.id}" is claimed and its probe passed on ${proof.date}: mark it fixed (\`status: 'fixed'\`, \`fixed: '${proof.date}'\`) and update the modules it held up.`,
      );
    }
  }

  for (const app of Object.values(APPS)) {
    const moduleIds = new Set<string>();
    for (const entry of app.modules) {
      const name = `${app.id}/${entry.id}`;
      if (moduleIds.has(entry.id)) found.push(`Duplicate module id "${name}".`);
      moduleIds.add(entry.id);
      for (const id of entry.asks ?? []) {
        if (!askIds.has(id)) {
          found.push(`Module "${name}" lists unknown ask "${id}".`);
        }
      }

      const holding = unfixedAsks(entry);
      const pending = entry.pending ?? [];
      if (entry.status === 'connected' && pending.length) {
        found.push(
          `Module "${name}" is connected but still has pending items: make it \`partial\`, or remove the items if they are done.`,
        );
      }
      if (entry.status === 'blocked' && holding.length === 0) {
        found.push(
          `Module "${name}" is blocked by nothing: no linked ask is open or claimed. Move it to \`ready\`, \`partial\` or \`connected\`.`,
        );
      }
      if (entry.status === 'partial') {
        if (holding.length === 0 && pending.length === 0) {
          found.push(
            `Module "${name}" is partly connected but nothing holds it back: no open or claimed ask and no pending item. Promote it to \`connected\`, or say what is pending.`,
          );
        }
        const proof = recordedFor(
          checkId({ kind: 'module', app: app.id, module: entry.id }),
        );
        if (
          holding.length === 0 &&
          pending.length > 0 &&
          pending.every((item) => item.owner === 'check') &&
          proof?.outcome === 'passed'
        ) {
          found.push(
            `Module "${name}" was verified on ${proof.date} and only check items held it back: remove them and promote it to \`connected\`.`,
          );
        }
      }
    }
  }

  for (const entry of EVIDENCE) {
    const { target } = entry;
    const known =
      target.kind === 'ask'
        ? askIds.has(target.ask)
        : APPS[target.app]?.modules.some(
            (candidate) => candidate.id === target.module,
          );
    if (!known) {
      found.push(
        `Evidence "${entry.id}" points at something no longer in the data: run \`pnpm status:smoke --record\` again.`,
      );
    }
  }
  return found;
}

/**
 * Throws when the data has a problem, so it fails the doc check and the
 * build instead of hiding an ask or showing a status that fell behind.
 */
export function validate(): void {
  const found = problems();
  if (found.length) {
    throw new Error(
      `Integration status data has ${found.length} ${found.length === 1 ? 'problem' : 'problems'}:\n${found.map((line) => `  - ${line}`).join('\n')}`,
    );
  }
}

/** Every app an ask touches: its modules' apps plus any it names itself. */
export function appsOf(ask: Ask): ReadonlyArray<AppId> {
  return APP_IDS.filter(
    (id) =>
      ask.apps?.includes(id) ||
      APPS[id].modules.some((entry) => entry.asks?.includes(ask.id)),
  );
}

function rank(ask: Ask): number {
  return ASK_PRIORITIES.indexOf(ask.priority);
}

export function countStatuses(app: AppStatus): Record<ModuleStatus, number> {
  const counts: Record<ModuleStatus, number> = {
    connected: 0,
    partial: 0,
    ready: 0,
    blocked: 0,
    'no-backend': 0,
  };
  for (const entry of app.modules) counts[entry.status] += 1;
  return counts;
}

/** A check with its verdict and critique, or null if its target is gone. */
export function toCheckReport(entry: CheckEvidence): CheckReport | null {
  const { target } = entry;
  if (target.kind === 'ask') {
    const ask = askOf(target.ask);
    if (!ask) return null;
    return {
      ...entry,
      title: ask.title,
      verdict: askVerdict(ask.status, entry.outcome),
      warnings: warningsOf(entry, { ask }),
    };
  }
  const found = APPS[target.app]?.modules.find(
    (candidate) => candidate.id === target.module,
  );
  if (!found) return null;
  return {
    ...entry,
    title: found.name,
    verdict: moduleVerdict(
      found.status,
      entry.outcome,
      onlyChecksHold(found, (id) => askOf(id)?.status),
    ),
    warnings: warningsOf(entry, { module: found }),
  };
}

/** Every recorded check, joined with today's data. */
export function allChecks(): CheckReport[] {
  return EVIDENCE.flatMap((entry) => {
    const check = toCheckReport(entry);
    return check ? [check] : [];
  });
}

/**
 * What the last unrecorded run (`smoke/.last-run.json`) found that the
 * recorded evidence does not show: a result that flipped, or a check that
 * was never recorded and calls for a status change.
 */
export function changesSince(
  lastRun: ReadonlyArray<CheckEvidence>,
): RunChange[] {
  return lastRun.flatMap((entry) => {
    const now = toCheckReport(entry);
    if (!now) return [];
    const before = recordedFor(entry.id);
    const flipped = before !== undefined && before.outcome !== now.outcome;
    const fresh = before === undefined && isActionable(now.verdict);
    if (!flipped && !fresh) return [];
    const result = now.outcome === 'passed' ? 'passes' : 'fails';
    const meaning = now.verdict
      ? ` ${VERDICT_INFO[now.verdict].label}: ${VERDICT_INFO[now.verdict].next}.`
      : '';
    const change: RunChange = {
      id: now.id,
      anchor:
        now.target.kind === 'ask'
          ? `ask-${now.target.ask}`
          : `module-${now.target.module}`,
      title: now.title,
      verdict: now.verdict,
      outcome: now.outcome,
      date: now.date,
      summary: flipped
        ? `Now ${result} (recorded as ${before.outcome} on ${before.date}).${meaning}`
        : `Not recorded yet; the last run ${result}.${meaning}`,
    };
    if (before) change.recorded = { outcome: before.outcome, date: before.date };
    return [change];
  });
}

function touchesApp(check: CheckEvidence, appId: AppId): boolean {
  const { target } = check;
  if (target.kind === 'module') return target.app === appId;
  const ask = askOf(target.ask);
  return ask !== undefined && appsOf(ask).includes(appId);
}

function toReportAsk(
  ask: Ask,
  appId: AppId,
  checks: ReadonlyMap<string, CheckReport>,
): ReportAsk {
  const check = checks.get(checkId({ kind: 'ask', ask: ask.id }));
  return {
    ...ask,
    modules: APPS[appId].modules
      .filter((entry) => entry.asks?.includes(ask.id))
      .map(({ id, name, status }) => ({ id, name, status })),
    otherApps: appsOf(ask).filter((id) => id !== appId),
    waitingOn: waitingOnAsk(ask),
    check,
    criteria: criteriaOf(ask, check),
    dependsOnAsks: (ask.dependsOn ?? []).flatMap((id) => {
      const other = askOf(id);
      return other ? [linkOf(other)] : [];
    }),
    waitingOnThis: ASKS.filter(
      (other) => other.status !== 'fixed' && other.dependsOn?.includes(ask.id),
    ).map(linkOf),
  };
}

function linkOf({ id, title, status }: Ask): AskLink {
  return { id, title, status };
}

/**
 * The ask's checklist, each item marked from the step of the same name in
 * its probe's last run. An item no step ran is "not tried".
 */
export function criteriaOf(
  ask: Ask,
  check: CheckEvidence | undefined,
): Criterion[] {
  return (ask.accept ?? []).map((text) => {
    const step = check?.steps.find((candidate) => candidate.title === text);
    const result =
      step?.outcome === 'passed'
        ? 'met'
        : step?.outcome === 'failed'
          ? 'not-met'
          : 'not-tried';
    const criterion: Criterion = { text, result };
    if (step?.note) criterion.note = step.note;
    return criterion;
  });
}

/**
 * One app's page data: its modules, every ask that touches it and, once the
 * smoke layer has recorded anything, the checks behind them. It does not
 * throw on a data problem: the page lists them (lint is what fails). Pass the last
 * run's entries (see `parseRun`) to also get what changed since the record.
 */
export function getAppReport(
  appId: AppId,
  lastRun: ReadonlyArray<CheckEvidence> = [],
): AppReport {
  const app = APPS[appId];
  const touching = ASKS.filter((ask) => appsOf(ask).includes(appId));
  const checks = allChecks().filter((check) => touchesApp(check, appId));
  const byId = new Map(checks.map((check) => [check.id, check]));

  const modules: ReportModule[] = app.modules.map((entry) => ({
    ...entry,
    waitingOn: waitingOnModule(entry),
    check: byId.get(checkId({ kind: 'module', app: appId, module: entry.id })),
  }));
  const asks = touching.map((ask) => toReportAsk(ask, appId, byId));

  // What a check could cover: wired modules and backend asks.
  const wired = modules.filter(
    (entry) => entry.status === 'connected' || entry.status === 'partial',
  );
  const probeable = asks.filter(
    (ask) =>
      ask.audience === 'backend' && (ask.status !== 'fixed' || ask.check),
  );
  const coverable = [...wired, ...probeable];
  const states = coverable.flatMap((entry) =>
    entry.check ? [testState(entry.check)] : [],
  );
  const count = (state: TestState): number =>
    states.filter((candidate) => candidate === state).length;

  return {
    app,
    updated: UPDATED,
    counts: countStatuses(app),
    modules,
    asks: asks
      .filter((ask) => ask.status !== 'fixed')
      // oxlint-disable-next-line unicorn/no-array-sort -- sorts the fresh array filter() returns; toSorted() needs the ES2023 lib
      .sort((a, b) => rank(a) - rank(b)),
    fixed: asks
      .filter((ask) => ask.status === 'fixed')
      // oxlint-disable-next-line unicorn/no-array-sort -- as above
      .sort((a, b) => (b.fixed ?? '').localeCompare(a.fixed ?? '')),
    problems: problems(),
    smoke: EVIDENCE.length > 0,
    checks,
    coverage: {
      total: coverable.length,
      tested: states.length,
      needsAction: count('needs-action'),
      passing: count('passing'),
      failing: count('failing'),
      waiting: count('waiting'),
      untested: coverable.length - states.length,
    },
    unchecked: {
      modules: wired
        .filter((entry) => !entry.check)
        .map(({ id, name }) => ({ id, name })),
      asks: probeable
        .filter((ask) => !ask.check)
        .map(({ id, title }) => ({ id, title })),
    },
    sinceRecord: changesSince(
      lastRun.filter((entry) => touchesApp(entry, appId)),
    ),
  };
}
