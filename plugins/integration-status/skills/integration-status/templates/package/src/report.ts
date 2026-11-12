import { ASKS } from './data/asks';
// One import per app data file.
import { __APP_CONST__ } from './data/__APP_ID__';
import {
  APP_IDS,
  ASK_PRIORITIES,
  type AppId,
  type AppReport,
  type AppStatus,
  type Ask,
  type ModuleStatus,
  type ReportAsk,
} from './types';

/** Bump with every data change; the page and the doc show it. */
export const UPDATED = '__TODAY__';

/** One entry per app id. */
export const APPS: Record<AppId, AppStatus> = {
  __APP_ID__: __APP_CONST__,
};

/**
 * Throws on an entry pointing at an unknown ask or a repeated id, so a typo
 * fails the doc check and the build instead of hiding an ask.
 */
export function validate(): void {
  const askIds = new Set<string>();
  for (const ask of ASKS) {
    if (askIds.has(ask.id)) throw new Error(`Duplicate ask id "${ask.id}"`);
    askIds.add(ask.id);
  }
  for (const app of Object.values(APPS)) {
    const moduleIds = new Set<string>();
    for (const entry of app.modules) {
      if (moduleIds.has(entry.id)) {
        throw new Error(`Duplicate entry id "${app.id}/${entry.id}"`);
      }
      moduleIds.add(entry.id);
      for (const id of entry.asks ?? []) {
        if (!askIds.has(id)) {
          throw new Error(
            `Module "${app.id}/${entry.id}" lists unknown ask "${id}"`,
          );
        }
      }
    }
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
    ready: 0,
    blocked: 0,
    'no-backend': 0,
  };
  for (const entry of app.modules) counts[entry.status] += 1;
  return counts;
}

function toReportAsk(ask: Ask, appId: AppId): ReportAsk {
  return {
    ...ask,
    modules: APPS[appId].modules
      .filter((entry) => entry.asks?.includes(ask.id))
      .map(({ id, name, status }) => ({ id, name, status })),
    otherApps: appsOf(ask).filter((id) => id !== appId),
  };
}

/** One app's page data: its modules and every ask that touches it. */
export function getAppReport(appId: AppId): AppReport {
  validate();
  const app = APPS[appId];
  const touching = ASKS.filter((ask) => appsOf(ask).includes(appId));

  return {
    app,
    updated: UPDATED,
    counts: countStatuses(app),
    asks: touching
      .filter((ask) => ask.status === 'open')
      .map((ask) => toReportAsk(ask, appId))
      .sort((a, b) => rank(a) - rank(b)),
    fixed: touching
      .filter((ask) => ask.status === 'fixed')
      .map((ask) => toReportAsk(ask, appId))
      .sort((a, b) => (b.fixed ?? '').localeCompare(a.fixed ?? '')),
  };
}
