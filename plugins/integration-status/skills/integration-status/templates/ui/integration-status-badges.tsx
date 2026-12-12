import * as React from 'react';

import { cn } from '__SCOPE__/ui/lib/utils';
import {
  isDisagreement,
  isWaitingForFix,
  testState,
} from '__SCOPE__/integration-status/evidence';
import type {
  AskKind,
  AskPriority,
  AskStatus,
  CheckReport,
  ModuleStatus,
  Strength,
  Verdict,
  WaitingOn,
} from '__SCOPE__/integration-status/types';
import {
  ASK_STATUS_INFO,
  KIND_INFO,
  PRIORITY_INFO,
  STATUS_INFO,
  STRENGTH_INFO,
  VERDICT_INFO,
  VERIFICATION_INFO,
  WAITING_INFO,
  explain,
} from '__SCOPE__/integration-status/labels';

/*
 * Self-contained pills so the page needs no custom Badge variants. Colours
 * are theme tokens (success, warning, primary, destructive, muted); each app
 * sets their values. Every pill carries its meaning, who acts and the next
 * step as a tooltip; the page's "How to read this page" panel draws each
 * label with these same components.
 */
const PILL =
  'inline-flex w-fit shrink-0 items-center rounded-full border px-2.5 py-1 text-xs leading-none font-bold whitespace-nowrap';

const TONE = {
  success: 'border-transparent bg-success/10 text-success',
  outline: 'border-border text-foreground',
  accent: 'border-transparent bg-primary/10 text-primary',
  warning: 'border-transparent bg-warning/10 text-warning',
  destructive: 'border-transparent bg-destructive/10 text-destructive',
  muted: 'border-transparent bg-muted text-muted-foreground',
} as const;

type Tone = keyof typeof TONE;

/** One pill. Exported so a page can draw a label that has no component. */
function IntegrationPill({
  tone,
  className,
  ...props
}: React.ComponentProps<'span'> & { tone: Tone }) {
  return <span className={cn(PILL, TONE[tone], className)} {...props} />;
}

const STATUS_TONE = {
  connected: 'success',
  partial: 'outline',
  ready: 'accent',
  blocked: 'warning',
  'no-backend': 'muted',
} as const satisfies Record<ModuleStatus, Tone>;

/** Partly connected reads as connected, outlined: wired, not all the way. */
const PARTIAL = 'border-success/40 text-success';

const PRIORITY_TONE = {
  urgent: 'destructive',
  high: 'warning',
  normal: 'outline',
  low: 'muted',
} as const satisfies Record<AskPriority, Tone>;

/** A module's status on the integration status page. */
function IntegrationStatusBadge({
  status,
  className,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & { status: ModuleStatus }) {
  return (
    <IntegrationPill
      tone={STATUS_TONE[status]}
      title={explain(STATUS_INFO[status])}
      className={cn(status === 'partial' && PARTIAL, className)}
      {...props}
    >
      {STATUS_INFO[status].label}
    </IntegrationPill>
  );
}

function IntegrationPriorityBadge({ priority }: { priority: AskPriority }) {
  return (
    <IntegrationPill
      tone={PRIORITY_TONE[priority]}
      title={explain(PRIORITY_INFO[priority])}
    >
      {PRIORITY_INFO[priority].label}
    </IntegrationPill>
  );
}

function IntegrationKindBadge({ kind }: { kind: AskKind }) {
  return (
    <IntegrationPill tone="outline" title={explain(KIND_INFO[kind])}>
      {KIND_INFO[kind].label}
    </IntegrationPill>
  );
}

/**
 * Where an ask stands. On the page only "claimed" is a badge (open and fixed
 * asks are their own tabs); the key shows all three in this style.
 */
function IntegrationAskStatusBadge({ status }: { status: AskStatus }) {
  return (
    <IntegrationPill
      tone={status === 'fixed' ? 'success' : 'outline'}
      title={explain(ASK_STATUS_INFO[status])}
      className={cn(status === 'claimed' && 'border-warning/50 text-warning')}
    >
      {ASK_STATUS_INFO[status].label}
    </IntegrationPill>
  );
}

/** An ask's priority, then its kind, then where it stands. */
function IntegrationAskBadges({
  priority,
  kind,
  product,
  status,
}: {
  priority: AskPriority;
  kind: AskKind;
  product: boolean;
  status?: AskStatus;
}) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <IntegrationPriorityBadge priority={priority} />
      <IntegrationKindBadge kind={kind} />
      {product ? <IntegrationPill tone="accent">For product</IntegrationPill> : null}
      {status === 'claimed' ? (
        <IntegrationAskStatusBadge status="claimed" />
      ) : null}
    </span>
  );
}

/** One "waiting on" chip. */
function IntegrationWaitingChip({ who }: { who: WaitingOn }) {
  return (
    <span
      title={explain(WAITING_INFO[who])}
      className="inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] leading-none font-semibold text-muted-foreground"
    >
      {WAITING_INFO[who].label}
    </span>
  );
}

/** Who has the next move. Empty for nobody. */
function IntegrationWaitingChips({
  waitingOn,
  className,
}: {
  waitingOn: ReadonlyArray<WaitingOn>;
  className?: string;
}) {
  if (waitingOn.length === 0) return null;
  return (
    <span
      aria-label={`Waiting on ${waitingOn.map((who) => WAITING_INFO[who].label).join(', ')}`}
      className={cn('flex flex-wrap items-center gap-1', className)}
    >
      {waitingOn.map((who) => (
        <IntegrationWaitingChip key={who} who={who} />
      ))}
    </span>
  );
}

/**
 * What the last test found, when it is more than "as the status says": a
 * break (red), a fix waiting on a deploy (amber), or good news that still
 * needs a status change (accent).
 */
function IntegrationVerdictBadge({
  verdict,
  date,
  className,
}: {
  verdict: Verdict;
  /** Shown after the label when given. */
  date?: string;
  className?: string;
}) {
  const tone: Tone = isDisagreement(verdict)
    ? 'destructive'
    : isWaitingForFix(verdict)
      ? 'warning'
      : verdict === 'agrees'
        ? 'outline'
        : 'accent';
  return (
    <IntegrationPill
      tone={tone}
      title={explain(VERDICT_INFO[verdict])}
      className={className}
    >
      {VERDICT_INFO[verdict].label}
      {date ? ` · ${date}` : null}
    </IntegrationPill>
  );
}

/**
 * The test line for an item whose result needs nothing: passing (green, amber
 * when a pass proves little), still failing as expected (grey), or no test.
 */
function IntegrationTestBadge({
  state,
  date,
  strength,
  className,
}: {
  state: 'verified' | 'failing' | 'unverified';
  date?: string;
  strength?: Strength;
  className?: string;
}) {
  if (state === 'unverified') {
    return (
      <IntegrationPill
        tone="outline"
        title={explain(VERIFICATION_INFO.unverified)}
        className={cn(
          'border-dashed font-semibold text-muted-foreground',
          className,
        )}
      >
        {VERIFICATION_INFO.unverified.label}
      </IntegrationPill>
    );
  }
  if (state === 'failing') {
    return (
      <IntegrationPill
        tone="muted"
        title={explain(VERIFICATION_INFO.failing)}
        className={className}
      >
        {VERIFICATION_INFO.failing.label}
        {date ? ` · ${date}` : null}
      </IntegrationPill>
    );
  }
  const proves = strength
    ? ` A pass ${STRENGTH_INFO[strength].meaning.replace(/^a pass /, '')}.`
    : '';
  return (
    <IntegrationPill
      tone="outline"
      title={`${explain(VERIFICATION_INFO.verified)}${proves}`}
      className={cn(
        strength === 'reachable' ? 'text-warning' : PARTIAL,
        className,
      )}
    >
      {VERIFICATION_INFO.verified.label}
      {date ? ` · ${date}` : null}
      {strength ? ` · ${STRENGTH_INFO[strength].label.toLowerCase()}` : null}
    </IntegrationPill>
  );
}

/**
 * Whether an automated test covers it and what it last found: "Passing ·
 * 2026-12-11 · responds only", "Still failing · 2026-12-11" when it fails as
 * the status predicts, or the result that needs action.
 */
function IntegrationVerificationBadge({
  check,
  className,
}: {
  check: CheckReport | undefined;
  className?: string;
}) {
  if (!check) {
    return <IntegrationTestBadge state="unverified" className={className} />;
  }
  const state = testState(check);
  if ((state === 'needs-action' || state === 'waiting') && check.verdict) {
    return (
      <IntegrationVerdictBadge verdict={check.verdict} className={className} />
    );
  }
  return (
    <IntegrationTestBadge
      state={state === 'failing' ? 'failing' : 'verified'}
      date={check.date}
      strength={state === 'failing' ? undefined : check.strength}
      className={className}
    />
  );
}

/** How much a pass of this check proves. */
function IntegrationStrengthBadge({ strength }: { strength: Strength }) {
  return (
    <IntegrationPill
      tone="outline"
      title={explain(STRENGTH_INFO[strength])}
      className={cn(
        'font-semibold',
        strength === 'reachable' && 'text-warning',
      )}
    >
      Proves: {STRENGTH_INFO[strength].label.toLowerCase()}
    </IntegrationPill>
  );
}

export {
  IntegrationPill,
  IntegrationStatusBadge,
  IntegrationPriorityBadge,
  IntegrationKindBadge,
  IntegrationAskStatusBadge,
  IntegrationAskBadges,
  IntegrationWaitingChip,
  IntegrationWaitingChips,
  IntegrationVerdictBadge,
  IntegrationTestBadge,
  IntegrationVerificationBadge,
  IntegrationStrengthBadge,
};
