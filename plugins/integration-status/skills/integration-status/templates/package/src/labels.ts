import type { AppId, AskKind, AskPriority, ModuleStatus } from './types';

/** Shared wording, so the page and the doc say the same thing. */

/** One entry per app id. */
export const APP_NAMES: Record<AppId, string> = {
  __APP_ID__: '__APP_NAME__',
};

export const STATUS_LABELS: Record<ModuleStatus, string> = {
  connected: 'Connected',
  ready: 'Ready to wire',
  blocked: 'Blocked',
  'no-backend': 'No backend',
};

export const STATUS_DESCRIPTIONS: Record<ModuleStatus, string> = {
  connected: 'wired and tested against the test backend',
  ready: 'endpoints exist, not wired yet',
  blocked: 'endpoints exist, an open ask stops the work',
  'no-backend': 'no endpoint yet',
};

export const KIND_LABELS: Record<AskKind, string> = {
  security: 'Security',
  bug: 'Bug',
  missing: 'Missing',
  contract: 'Contract',
  environment: 'Test environment',
  question: 'Question',
};

export const PRIORITY_LABELS: Record<AskPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
  low: 'Low',
};
