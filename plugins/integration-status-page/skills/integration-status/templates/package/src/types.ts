/**
 * The shape of the integration status: every app's modules and every ask to
 * the backend (or product), with where, what and why. One source for the
 * in-app `/integration-status` pages and `docs/api-integration-status.md`.
 */

import { APP_IDS } from './data/apps';

/** The repo lists its apps in src/data/apps.ts. */
export { APP_IDS };

export type AppId = (typeof APP_IDS)[number];

/**
 * - `connected`: wired, and it works against the test backend.
 * - `partial`: wired, but part of it is held back (see `pending` and `asks`).
 * - `ready`: the endpoints exist; the screen is not wired yet.
 * - `blocked`: the endpoints exist, but an ask stops the work.
 * - `no-backend`: no endpoint yet.
 */
export const MODULE_STATUSES = [
  'connected',
  'partial',
  'ready',
  'blocked',
  'no-backend',
] as const;

export type ModuleStatus = (typeof MODULE_STATUSES)[number];

/** Who has the next move on a module or an ask. */
export const WAITING_ON = ['frontend', 'backend', 'product', 'check'] as const;

export type WaitingOn = (typeof WAITING_ON)[number];

/** One thing that holds a wired module back, other than an ask. */
export interface PendingItem {
  /** What is left, in one sentence. */
  what: string;
  /**
   * - `frontend`: code still to write (mock data to replace, a field to wire).
   * - `check`: works as far as anyone knows; needs a browser or staging check.
   */
  owner: 'frontend' | 'check';
}

/** One screen or feature of an app, as the people in a demo see it. */
export interface Module {
  /** Unique within the app; the page's `#module-<id>` anchor. */
  id: string;
  /** The heading it is listed under ("Account", "Courses"). */
  area: string;
  name: string;
  status: ModuleStatus;
  routes: ReadonlyArray<string>;
  /** SDK function or `METHOD /path` names. */
  endpoints: ReadonlyArray<string>;
  /** What works, what shows "Not available", and why. One or two sentences. */
  note: string;
  /** Ids of the asks that stop or limit this module. */
  asks?: ReadonlyArray<string>;
  /** Why a `partial` module is not `connected` yet, beyond its asks. */
  pending?: ReadonlyArray<PendingItem>;
}

export const ASK_KINDS = [
  'security',
  'bug',
  'missing',
  'contract',
  'environment',
  'question',
] as const;

export type AskKind = (typeof ASK_KINDS)[number];

export const ASK_PRIORITIES = ['urgent', 'high', 'normal', 'low'] as const;

export type AskPriority = (typeof ASK_PRIORITIES)[number];

/**
 * - `open`: logged, not answered.
 * - `claimed`: said to be fixed, not yet checked on the test backend. It
 *   still holds its modules up.
 * - `fixed`: checked. Kept, never deleted.
 */
export const ASK_STATUSES = ['open', 'claimed', 'fixed'] as const;

export type AskStatus = (typeof ASK_STATUSES)[number];

/** One thing that happened to an ask. */
export interface AskEvent {
  /** YYYY-MM-DD. */
  date: string;
  /** What happened and what it showed, in a sentence or two. */
  text: string;
}

export interface Ask {
  /** Unique; the page's `#ask-<id>` anchor and the doc's heading anchor. */
  id: string;
  title: string;
  kind: AskKind;
  priority: AskPriority;
  /** Who answers it. Product questions have no endpoint to fix. */
  audience: 'backend' | 'product';
  status: AskStatus;
  /** YYYY-MM-DD, when it was found (or last re-checked). */
  logged: string;
  /** YYYY-MM-DD, set with `status: 'claimed'` (and kept once fixed). */
  claimed?: string;
  /** YYYY-MM-DD, set with `status: 'fixed'`. */
  fixed?: string;
  /** Endpoints and screens involved. */
  where: ReadonlyArray<string>;
  /** The exact ask. */
  what: string;
  /** What it breaks or risks for the people using the apps. */
  why: string;
  /**
   * Done when every item holds: the ask's acceptance checklist. Write each
   * item as a result someone can see ("A ticket comes with its
   * `reference`"), not a task. The probe runs one `criterion` step per item,
   * worded the same, so the page can mark each one met or not met.
   */
  accept?: ReadonlyArray<string>;
  /**
   * Ask ids this one waits on (a deploy, another fix). Rendered as links,
   * and the other ask lists this one under "Waiting on this". Say it here,
   * not in prose.
   */
  dependsOn?: ReadonlyArray<string>;
  /** Dated events, newest first: found, re-checked, claimed, reopened. */
  history?: ReadonlyArray<AskEvent>;
  /** Sub-points too long for `what`. Older asks; new ones use `accept` and `history`. */
  details?: ReadonlyArray<string>;
  /** How it was answered or fixed, once it was. */
  answer?: string;
  /** Where the history lives outside this data: a ticket id or a doc path. */
  refs?: ReadonlyArray<string>;
  /** Apps it affects that no module lists (derived from modules otherwise). */
  apps?: ReadonlyArray<AppId>;
}

export interface AppStatus {
  id: AppId;
  name: string;
  /** Local dev port, shown in the header. */
  port: number;
  /**
   * The app's opening paragraph: who uses it and what it covers, in the
   * reader's words, then one line on what mainly holds it back. Not the
   * module counts, the status rules, per-module detail or file links: the
   * page already shows those.
   */
  summary: string;
  modules: ReadonlyArray<Module>;
}

/* ------------------------------------------------------------------ */
/* Evidence: what a check did and what came back (the smoke layer).   */
/* ------------------------------------------------------------------ */

/**
 * How much a passing check proves.
 * - `reachable`: it responds.
 * - `data`: real data from the backend is asserted.
 * - `behaviour`: the action is done and its result confirmed.
 */
export const STRENGTHS = ['reachable', 'data', 'behaviour'] as const;

export type Strength = (typeof STRENGTHS)[number];

export type CheckTarget =
  | { kind: 'ask'; ask: string }
  | { kind: 'module'; app: AppId; module: string };

export interface CheckStep {
  title: string;
  /** `skipped`: a checklist item the probe could not try (say why in `note`). */
  outcome: 'passed' | 'failed' | 'skipped';
  /** What the step found, in a few words ("682 of 715 served"). Never a body. */
  note?: string;
}

/** One `accept` item of an ask, marked from its probe's last run. */
export interface Criterion {
  text: string;
  result: 'met' | 'not-met' | 'not-tried';
  note?: string;
}

/** Another ask, as a link. */
export type AskLink = Pick<Ask, 'id' | 'title' | 'status'>;

/** Method, path and status only: never headers, tokens or bodies. */
export interface CheckRequest {
  method: string;
  path: string;
  status: number;
}

/** One check's last result, as the reporter wrote it. */
export interface CheckEvidence {
  /** `ask-<askId>` or `module-<appId>-<moduleId>`; the `#check-<id>` anchor. */
  id: string;
  target: CheckTarget;
  /** The check's file, relative to the package. */
  file: string;
  /** What a pass proves, in one sentence. */
  intent: string;
  /** What a pass does not prove. */
  gaps: ReadonlyArray<string>;
  strength: Strength;
  steps: ReadonlyArray<CheckStep>;
  requests: ReadonlyArray<CheckRequest>;
  /** The ask's or module's status when the check ran. */
  statusAtRun: string;
  outcome: 'passed' | 'failed';
  /** The assertion message, trimmed. */
  failure?: string;
  /** YYYY-MM-DD. */
  date: string;
  commit?: string;
  /** Retries it needed before this outcome. */
  retries: number;
  /** The check's code, shown on the page. */
  source: string;
}

/**
 * What a result means against the status in the data today.
 * - `agrees`: the result is what the status predicts.
 * - `regression`: a connected module or a fixed ask now fails.
 * - `silent-fix`: an open ask's probe now passes.
 * - `claim-confirmed`: a claimed ask's probe passes; mark it fixed.
 * - `claim-not-met`: a claimed ask's probe still fails.
 * - `promote`: a partly connected module's smoke passes and only check
 *   items hold it back (no open or claimed ask, no other pending work).
 */
export const VERDICTS = [
  'agrees',
  'regression',
  'silent-fix',
  'claim-confirmed',
  'claim-not-met',
  'promote',
] as const;

export type Verdict = (typeof VERDICTS)[number];

/** A check joined with today's data: its verdict and the derived critique. */
export interface CheckReport extends CheckEvidence {
  /** The ask's title or the module's name. */
  title: string;
  /** Null when the target's status has no expectation (ready, blocked…). */
  verdict: Verdict | null;
  /** Derived critique, recomputed on every render. */
  warnings: ReadonlyArray<string>;
}

/** A difference between the last (unrecorded) run and the recorded evidence. */
export interface RunChange {
  id: string;
  /** The page anchor of the ask or module it is about. */
  anchor: string;
  title: string;
  verdict: Verdict | null;
  outcome: 'passed' | 'failed';
  date: string;
  /** What the record said before this run; absent when it was never recorded. */
  recorded?: { outcome: 'passed' | 'failed'; date: string };
  /** What changed, in a sentence. */
  summary: string;
}

/* ------------------------------------------------------------------ */
/* The report: one app's slice, ready for its page.                   */
/* ------------------------------------------------------------------ */

export interface ReportModule extends Module {
  waitingOn: ReadonlyArray<WaitingOn>;
  check?: CheckReport;
}

export interface ReportAsk extends Ask {
  /** This app's modules it blocks or limits. */
  modules: ReadonlyArray<Pick<Module, 'id' | 'name' | 'status'>>;
  /** Other apps it also affects. */
  otherApps: ReadonlyArray<AppId>;
  waitingOn: ReadonlyArray<WaitingOn>;
  check?: CheckReport;
  /** `accept`, each marked from the probe's last run. */
  criteria: ReadonlyArray<Criterion>;
  /** The asks in `dependsOn`. */
  dependsOnAsks: ReadonlyArray<AskLink>;
  /** Open or claimed asks whose `dependsOn` names this one. */
  waitingOnThis: ReadonlyArray<AskLink>;
}

export interface Coverage {
  /** Wired modules plus backend asks a probe could cover. */
  total: number;
  /** Those with a recorded test. */
  tested: number;
  /** The result calls for a fix or a status change. */
  needsAction: number;
  /** Passes, as the status says. */
  passing: number;
  /** Fails, as the status says: still broken or still held back. */
  failing: number;
  /** A claimed fix that is not on the test backend yet. */
  waiting: number;
  /** No test yet. */
  untested: number;
}

export interface AppReport {
  app: AppStatus;
  /** When the data was last updated (YYYY-MM-DD). */
  updated: string;
  counts: Record<ModuleStatus, number>;
  /** The app's modules with who they wait on and their check. */
  modules: ReadonlyArray<ReportModule>;
  /** Open and claimed asks touching this app, most urgent first. */
  asks: ReadonlyArray<ReportAsk>;
  /** Asks fixed since they were logged, newest first. */
  fixed: ReadonlyArray<ReportAsk>;
  /** What is wrong with the data (see `problems()`); lint fails on these. */
  problems: ReadonlyArray<string>;
  /** True once any evidence is recorded: the page shows the smoke layer. */
  smoke: boolean;
  /** Every recorded check touching this app. */
  checks: ReadonlyArray<CheckReport>;
  /**
   * What an automated test could cover (wired modules and backend asks),
   * split by where each stands. The five groups add up to `total`; `tested`
   * is everything but `untested`.
   */
  coverage: Coverage;
  /** Wired modules and unfixed backend asks no check covers. */
  unchecked: {
    modules: ReadonlyArray<Pick<Module, 'id' | 'name'>>;
    asks: ReadonlyArray<Pick<Ask, 'id' | 'title'>>;
  };
  /** What the last unrecorded run found that the record does not show. */
  sinceRecord: ReadonlyArray<RunChange>;
}
