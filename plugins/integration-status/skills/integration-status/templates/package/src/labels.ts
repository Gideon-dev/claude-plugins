import type {
  AppId,
  AskKind,
  AskPriority,
  AskStatus,
  ModuleStatus,
  Strength,
  Verdict,
  WaitingOn,
} from './types';

/**
 * Shared wording, so the page and the doc say the same thing. Every label
 * says what it means, who acts on it and what the next step is; the page's
 * "How to read this" panel, the badge tooltips and the doc's Key section all
 * render from here.
 */

export interface LabelInfo {
  label: string;
  /** What it means, as a sentence fragment. */
  meaning: string;
  /** Who has the next move. */
  owner: string;
  /** What that move is. */
  next: string;
}

/** One entry per app id. */
export const APP_NAMES: Record<AppId, string> = {
  __APP_ID__: '__APP_NAME__',
};

export const STATUS_INFO: Record<ModuleStatus, LabelInfo> = {
  connected: {
    label: 'Connected',
    meaning: 'wired, and it works against the test backend',
    owner: 'Nobody',
    next: 'Keep its check passing',
  },
  partial: {
    label: 'Partly connected',
    meaning: 'wired, but part of it is held back',
    owner: 'See its "waiting on" chips; often more than one',
    next: 'Clear each reason listed on the module',
  },
  ready: {
    label: 'Ready to wire',
    meaning: 'endpoints exist, the screen is not wired yet',
    owner: 'Frontend',
    next: 'Wire the screen',
  },
  blocked: {
    label: 'Blocked',
    meaning: 'endpoints exist, an ask stops the work',
    owner: 'Backend or Product, from the ask',
    next: 'Answer the ask',
  },
  'no-backend': {
    label: 'No backend',
    meaning: 'no endpoint yet',
    owner: 'Backend',
    next: 'Build the endpoint',
  },
};

export const ASK_STATUS_INFO: Record<AskStatus, LabelInfo> = {
  open: {
    label: 'Open',
    meaning: 'logged, not answered',
    owner: 'Backend or Product, from the ask',
    next: 'Fix it or decide',
  },
  claimed: {
    label: 'Claimed, not verified',
    meaning: 'said to be fixed, not yet checked on the test backend',
    owner: 'Check (frontend, or the ask’s probe)',
    next: 'Run the probe against the test backend',
  },
  fixed: {
    label: 'Fixed',
    meaning: 'checked on the test backend',
    owner: 'Nobody',
    next: 'Kept as history',
  },
};

export const WAITING_INFO: Record<WaitingOn, LabelInfo> = {
  frontend: {
    label: 'Frontend',
    meaning: 'frontend code is still to be written',
    owner: 'Frontend',
    next: 'Wire the screen or replace the mock data',
  },
  backend: {
    label: 'Backend',
    meaning: 'an ask to the backend is not answered, or no endpoint exists',
    owner: 'Backend',
    next: 'Answer the ask',
  },
  product: {
    label: 'Product',
    meaning: 'a product decision is needed',
    owner: 'Product',
    next: 'Decide',
  },
  check: {
    label: 'Check',
    meaning: 'it should work; nobody has confirmed it in a browser or on the test backend',
    owner: 'Frontend, or the smoke suite',
    next: 'Run the check and record it',
  },
};

export const KIND_INFO: Record<AskKind, LabelInfo> = {
  security: {
    label: 'Security',
    meaning: 'data or actions are exposed to people who should not have them',
    owner: 'Backend',
    next: 'Close it first',
  },
  bug: {
    label: 'Bug',
    meaning: 'the endpoint exists and misbehaves',
    owner: 'Backend',
    next: 'Fix the behaviour',
  },
  missing: {
    label: 'Missing',
    meaning: 'an endpoint or field the screen needs does not exist',
    owner: 'Backend',
    next: 'Build it',
  },
  contract: {
    label: 'Contract',
    meaning: 'the response differs from the spec (shape, naming, status code)',
    owner: 'Backend',
    next: 'Match the spec, or change the spec',
  },
  environment: {
    label: 'Test environment',
    meaning: 'the test backend lacks data, seeding or configuration',
    owner: 'Backend',
    next: 'Seed or configure the test backend',
  },
  question: {
    label: 'Question',
    meaning: 'a decision is needed before the work can go on',
    owner: 'Product (or Backend)',
    next: 'Answer it',
  },
};

export const PRIORITY_INFO: Record<AskPriority, LabelInfo> = {
  urgent: {
    label: 'Urgent',
    meaning: 'a security hole, or it blocks a demo',
    owner: 'From the ask',
    next: 'Now',
  },
  high: {
    label: 'High',
    meaning: 'it blocks a module',
    owner: 'From the ask',
    next: 'This sprint',
  },
  normal: {
    label: 'Normal',
    meaning: 'it limits a module',
    owner: 'From the ask',
    next: 'When planned',
  },
  low: {
    label: 'Low',
    meaning: 'nice to have',
    owner: 'From the ask',
    next: 'When convenient',
  },
};

export type Verification = 'verified' | 'unverified' | 'disagrees';

export const VERIFICATION_INFO: Record<Verification, LabelInfo> = {
  verified: {
    label: 'Verified',
    meaning: 'a check ran on the date shown and agrees with the status',
    owner: 'Nobody',
    next: 'Run it again when it ages',
  },
  unverified: {
    label: 'Unverified',
    meaning: 'no check covers it; the status is someone’s word',
    owner: 'Whoever wired it or logged it',
    next: 'Write the check',
  },
  disagrees: {
    label: 'Disagrees',
    meaning: 'the last check contradicts the status',
    owner: 'Frontend triages',
    next: 'Fix it, or change the status',
  },
};

export const VERDICT_INFO: Record<Verdict, LabelInfo> = {
  agrees: {
    label: 'Agrees',
    meaning: 'the result is what the status predicts',
    owner: 'Nobody',
    next: 'Nothing',
  },
  regression: {
    label: 'Regression',
    meaning: 'a connected module or a fixed ask now fails',
    owner: 'Frontend triages, then Frontend or Backend',
    next: 'Find which side broke; fix it or reopen the ask',
  },
  'silent-fix': {
    label: 'Fixed without notice',
    meaning: 'an open ask’s probe now passes',
    owner: 'Frontend',
    next: 'Mark the ask fixed and unblock its modules',
  },
  'claim-confirmed': {
    label: 'Claim confirmed',
    meaning: 'a claimed ask’s probe passes',
    owner: 'Frontend',
    next: 'Mark the ask fixed',
  },
  'claim-not-met': {
    label: 'Claim not met',
    meaning: 'a claimed ask’s probe still fails',
    owner: 'Backend',
    next: 'Look again; the fix has not reached the test backend',
  },
  promote: {
    label: 'Ready to promote',
    meaning: 'a partly connected module’s check passes',
    owner: 'Frontend',
    next: 'Clear its check items and mark it connected',
  },
};

export const STRENGTH_INFO: Record<Strength, LabelInfo> = {
  reachable: {
    label: 'Reachable',
    meaning: 'a pass proves it responds, nothing more',
    owner: 'Whoever wrote the check',
    next: 'Assert real data',
  },
  data: {
    label: 'Data',
    meaning: 'a pass proves real data came back from the backend',
    owner: 'Whoever wrote the check',
    next: 'Do the action and confirm its result',
  },
  behaviour: {
    label: 'Behaviour',
    meaning: 'a pass proves the action works and its result is confirmed',
    owner: 'Nobody',
    next: 'Nothing',
  },
};

function labelsOf<Key extends string>(
  info: Record<Key, LabelInfo>,
): Record<Key, string> {
  const out = {} as Record<Key, string>;
  for (const key of Object.keys(info) as Key[]) out[key] = info[key].label;
  return out;
}

function meaningsOf<Key extends string>(
  info: Record<Key, LabelInfo>,
): Record<Key, string> {
  const out = {} as Record<Key, string>;
  for (const key of Object.keys(info) as Key[]) out[key] = info[key].meaning;
  return out;
}

export const STATUS_LABELS = labelsOf(STATUS_INFO);
export const STATUS_DESCRIPTIONS = meaningsOf(STATUS_INFO);
export const ASK_STATUS_LABELS = labelsOf(ASK_STATUS_INFO);
export const WAITING_LABELS = labelsOf(WAITING_INFO);
export const KIND_LABELS = labelsOf(KIND_INFO);
export const PRIORITY_LABELS = labelsOf(PRIORITY_INFO);
export const VERDICT_LABELS = labelsOf(VERDICT_INFO);
export const STRENGTH_LABELS = labelsOf(STRENGTH_INFO);

/** "Meaning. Who acts: X. Next: Y." for a tooltip. */
export function explain(info: LabelInfo): string {
  const meaning = info.meaning.charAt(0).toUpperCase() + info.meaning.slice(1);
  return `${meaning}. Who acts: ${info.owner}. Next: ${info.next}.`;
}

/** The groups the key panel and the doc's Key section list, in order. */
export const KEY_GROUPS: ReadonlyArray<{
  title: string;
  /** Shown only once evidence is recorded. */
  smoke?: boolean;
  entries: ReadonlyArray<LabelInfo>;
}> = [
  { title: 'Module status', entries: Object.values(STATUS_INFO) },
  { title: 'Ask status', entries: Object.values(ASK_STATUS_INFO) },
  { title: 'Waiting on', entries: Object.values(WAITING_INFO) },
  { title: 'Ask kind', entries: Object.values(KIND_INFO) },
  { title: 'Priority', entries: Object.values(PRIORITY_INFO) },
  {
    title: 'Verification',
    smoke: true,
    entries: Object.values(VERIFICATION_INFO),
  },
  { title: 'Check result', smoke: true, entries: Object.values(VERDICT_INFO) },
  {
    title: 'Check strength',
    smoke: true,
    entries: Object.values(STRENGTH_INFO),
  },
];
