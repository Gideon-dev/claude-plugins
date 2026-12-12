/**
 * The annotation a screen check carries when its app isn't running: the
 * check is skipped, and the reporter drops any earlier unrecorded result
 * for it, since a run that never reached the app says nothing about it.
 */
export const APP_DOWN = 'integration-status:app-down';
