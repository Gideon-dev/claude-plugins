import * as React from 'react';

import { cn } from '__SCOPE__/ui/lib/utils';
import type {
  AskKind,
  AskPriority,
  ModuleStatus,
} from '__SCOPE__/integration-status/types';
import {
  KIND_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from '__SCOPE__/integration-status/labels';

/*
 * Self-contained pills so the page needs no custom Badge variants. Colours
 * are theme tokens (success, warning, primary, destructive, muted); each app
 * sets their values.
 */
const PILL =
  'inline-flex w-fit shrink-0 items-center rounded-full border px-2.5 py-1 text-xs leading-none font-bold whitespace-nowrap';

const STATUS_CLASS = {
  connected: 'border-transparent bg-success/10 text-success',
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
    <span className={cn(PILL, STATUS_CLASS[status], className)} {...props}>
      {STATUS_LABELS[status]}
    </span>
  );
}

/** An ask's priority, then its kind. */
function IntegrationAskBadges({
  priority,
  kind,
  product,
}: {
  priority: AskPriority;
  kind: AskKind;
  product: boolean;
}) {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className={cn(PILL, PRIORITY_CLASS[priority])}>
        {PRIORITY_LABELS[priority]}
      </span>
      <span className={cn(PILL, 'border-border text-foreground')}>
        {KIND_LABELS[kind]}
      </span>
      {product ? (
        <span className={cn(PILL, 'border-transparent bg-primary/10 text-primary')}>
          For product
        </span>
      ) : null}
    </span>
  );
}

export { IntegrationStatusBadge, IntegrationAskBadges };
