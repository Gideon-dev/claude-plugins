/**
 * The shape of the integration status: every app's modules and every ask to
 * the backend (or product), with where, what and why. One source for the
 * in-app `/integration-status` pages and `docs/api-integration-status.md`.
 */

/** One id per app under apps/. */
export const APP_IDS = ['__APP_ID__'] as const;

export type AppId = (typeof APP_IDS)[number];

/**
 * - `connected`: wired and exercised against the test backend.
 * - `ready`: the endpoints exist; the screen is not wired yet.
 * - `blocked`: the endpoints exist, but an open ask stops the work.
 * - `no-backend`: no endpoint yet.
 */
export const MODULE_STATUSES = [
  'connected',
  'ready',
  'blocked',
  'no-backend',
] as const;

export type ModuleStatus = (typeof MODULE_STATUSES)[number];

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

export interface Ask {
  /** Unique; the page's `#ask-<id>` anchor and the doc's heading anchor. */
  id: string;
  title: string;
  kind: AskKind;
  priority: AskPriority;
  /** Who answers it. Product questions have no endpoint to fix. */
  audience: 'backend' | 'product';
  status: 'open' | 'fixed';
  /** YYYY-MM-DD, when it was found (or last re-checked). */
  logged: string;
  /** YYYY-MM-DD, set with `status: 'fixed'`. */
  fixed?: string;
  /** Endpoints and screens involved. */
  where: ReadonlyArray<string>;
  /** The exact ask. */
  what: string;
  /** What it breaks or risks for the people using the apps. */
  why: string;
  /** Sub-points too long for `what`. */
  details?: ReadonlyArray<string>;
  /** Apps it affects that no module lists (derived from modules otherwise). */
  apps?: ReadonlyArray<AppId>;
}

export interface AppStatus {
  id: AppId;
  name: string;
  /** Local dev port, shown in the header. */
  port: number;
  /** One or two sentences: where the app stands overall. */
  summary: string;
  modules: ReadonlyArray<Module>;
}

/** One app's slice, ready for its page: modules plus the asks they touch. */
export interface AppReport {
  app: AppStatus;
  /** When the data was last updated (YYYY-MM-DD). */
  updated: string;
  counts: Record<ModuleStatus, number>;
  /** Open asks touching this app, most urgent first. */
  asks: ReadonlyArray<ReportAsk>;
  /** Asks fixed since they were logged, newest first. */
  fixed: ReadonlyArray<ReportAsk>;
}

export interface ReportAsk extends Ask {
  /** This app's modules it blocks or limits. */
  modules: ReadonlyArray<Pick<Module, 'id' | 'name' | 'status'>>;
  /** Other apps it also affects. */
  otherApps: ReadonlyArray<AppId>;
}
