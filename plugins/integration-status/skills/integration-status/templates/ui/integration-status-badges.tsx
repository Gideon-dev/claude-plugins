import * as React from 'react';

import { cn } from '__SCOPE__/ui/lib/utils';
import {
  isActionable,
  isDisagreement,
} from '__SCOPE__/integration-status/evidence';
import type {
  AskKind,
  AskPriority,
  AskStatus,
  CheckReport,
  ModuleStatus,
  Strength,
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
 * step as a tooltip; the same text is in the page's "How to read this" panel.
 */
const PILL =
  'inline-flex w-fit shrink-0 items-center rounded-full border px-2.5 py-1 text-xs leading-none font-bold whitespace-nowrap';

const STATUS_CLASS = {
  connected: 'border-transparent bg-success/10 text-success',
  partial: 'border-success/40 text-success',
  ready: 'border-transparent bg-primary/10 text-primary',
  blocked: 'border-transparent bg-warning/10 text-warning',
  'no-backend': 'border-transparent bg-muted text-muted-foreground',
} as const satisfies Record<ModuleStatus, string>;

const PRIORITY_CLASS = {
  urgent: 'border-transparent bg-destructive/10 text-destructive',
  high: 'border-transparent bg-warning/10 text-warning',
  normal: 'border-border text-foreground',
  low: 'border-transparent bg-muted text-muted-foreground',
} as const satisfies Record<AskPriority, string>;

/** A module's status on the integration status page. */
function IntegrationStatusBadge({
  status,
  className,
  ...props
}: Omit<React.ComponentProps<'span'>, 'children'> & { status: ModuleStatus }) {
  return (
    <span
      title={explain(STATUS_INFO[status])}
      className={cn(PILL, STATUS_CLASS[status], className)}
      {...props}
    >
      {STATUS_INFO[status].label}
    </span>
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
      <span
        title={explain(PRIORITY_INFO[priority])}
        className={cn(PILL, PRIORITY_CLASS[priority])}
      >
        {PRIORITY_INFO[priority].label}
      </span>
      <span
        title={explain(KIND_INFO[kind])}
        className={cn(PILL, 'border-border text-foreground')}
      >
        {KIND_INFO[kind].label}
      </span>
      {product ? (
        <span
          className={cn(PILL, 'border-transparent bg-primary/10 text-primary')}
        >
          For product
        </span>
      ) : null}
      {status === 'claimed' ? (
        <span
          title={explain(ASK_STATUS_INFO.claimed)}
          className={cn(PILL, 'border-warning/50 text-warning')}
        >
          {ASK_STATUS_INFO.claimed.label}
        </span>
      ) : null}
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
        <span
          key={who}
          title={explain(WAITING_INFO[who])}
          className="inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] leading-none font-semibold text-muted-foreground"
        >
          {WAITING_INFO[who].label}
        </span>
      ))}
    </span>
  );
}

/** Whether a check stands behind the status, and what it last said. */
function IntegrationVerificationBadge({
  check,
  className,
}: {
  check: CheckReport | undefined;
  className?: string;
}) {
  if (!check) {
    return (
      <span
        title={explain(VERIFICATION_INFO.unverified)}
        className={cn(
          PILL,
          'border-dashed border-border font-semibold text-muted-foreground',
          className,
        )}
      >
        {VERIFICATION_INFO.unverified.label}
      </span>
    );
  }
  const { verdict } = check;
  if (verdict && isActionable(verdict)) {
    return (
      <span
        title={explain(VERDICT_INFO[verdict])}
        className={cn(
          PILL,
          isDisagreement(verdict)
            ? 'border-transparent bg-destructive/10 text-destructive'
            : 'border-transparent bg-primary/10 text-primary',
          className,
        )}
      >
        {VERDICT_INFO[verdict].label}
      </span>
    );
  }
  return (
    <span
      title={explain(VERIFICATION_INFO.verified)}
      className={cn(
        PILL,
        'border-success/40 font-semibold text-success',
        className,
      )}
    >
      Verified {check.date}
    </span>
  );
}

/** How much a pass of this check proves. */
function IntegrationStrengthBadge({ strength }: { strength: Strength }) {
  return (
    <span
      title={explain(STRENGTH_INFO[strength])}
      className={cn(
        PILL,
        'border-border font-semibold',
        strength === 'reachable' ? 'text-warning' : 'text-foreground',
      )}
    >
      Strength: {STRENGTH_INFO[strength].label.toLowerCase()}
    </span>
  );
}

export {
  IntegrationStatusBadge,
  IntegrationAskBadges,
  IntegrationWaitingChips,
  IntegrationVerificationBadge,
  IntegrationStrengthBadge,
};
