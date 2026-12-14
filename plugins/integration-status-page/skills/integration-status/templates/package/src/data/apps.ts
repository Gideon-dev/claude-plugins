import type { AppId, AppStatus } from '../types';
// One import per app data file.
import { __APP_CONST__ } from './__APP_ID__';

/*
 * The repo's list of apps. Like the rest of src/data, this file is the
 * repo's own: updating the plugin never changes it. Everything else the
 * plugin copied in is the plugin's, and an update may replace it.
 */

/** One id per app under apps/. */
export const APP_IDS = ['__APP_ID__'] as const;

/** One display name per app id. */
export const APP_NAMES: Record<AppId, string> = {
  __APP_ID__: '__APP_NAME__',
};

/** One data file per app id. */
export const APPS: Record<AppId, AppStatus> = {
  __APP_ID__: __APP_CONST__,
};

/** Bump with every data change; the page and the doc show it. */
export const UPDATED = '__TODAY__';
