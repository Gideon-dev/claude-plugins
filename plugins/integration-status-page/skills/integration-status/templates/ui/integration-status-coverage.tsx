import * as React from 'react';

import { cn } from '__SCOPE__/ui/lib/utils';
import type { Coverage } from '__SCOPE__/integration-status/types';
import {
  VERDICT_INFO,
  VERIFICATION_INFO,
  explain,
} from '__SCOPE__/integration-status/labels';

const TILE =
  'flex flex-col gap-2 rounded-xl border border-border bg-card p-3 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50';

/** A bar segment's flex-grow: its count. */
function shareStyle(count: number): React.CSSProperties {
  return { flexGrow: count };
}

/**
 * The "Automated tests" tile: of everything a test could cover (wired screens
 * and backend asks), how many have one, split by what the last test found.
 * The five groups add up to the total, and the bar and the legend show the
 * same split.
 */
function IntegrationStatusCoverage({
  coverage,
  onOpen,
}: {
  coverage: Coverage;
  /** Opens the Checks tab. */
  onOpen: () => void;
}) {
  const groups = [
    {
      id: 'needs-action',
      label: 'Needs action',
      count: coverage.needsAction,
      dot: 'bg-destructive',
      hint: 'A result calls for a fix or a status change. Who acts: Frontend triages. Next: see "Needs action now".',
    },
    {
      id: 'passing',
      label: VERIFICATION_INFO.verified.label,
      count: coverage.passing,
      dot: 'bg-success',
      hint: explain(VERIFICATION_INFO.verified),
    },
    {
      id: 'failing',
      label: `${VERIFICATION_INFO.failing.label}, as expected`,
      count: coverage.failing,
      dot: 'bg-muted-foreground/45',
      hint: explain(VERIFICATION_INFO.failing),
    },
    {
      id: 'waiting',
      label: VERDICT_INFO['claim-not-met'].label,
      count: coverage.waiting,
      dot: 'bg-warning',
      hint: explain(VERDICT_INFO['claim-not-met']),
    },
    {
      id: 'untested',
      label: 'No test yet',
      count: coverage.untested,
      dot: 'border border-dashed border-muted-foreground/60 bg-transparent',
      hint: explain(VERIFICATION_INFO.unverified),
    },
  ];

  return (
    <button type="button" onClick={onOpen} className={TILE}>
      <span className="text-xs font-semibold text-muted-foreground">
        Automated tests
      </span>
      <span className="flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-2xl font-extrabold tabular-nums">
          {coverage.tested}
        </span>
        <span className="text-sm font-semibold text-muted-foreground">
          of {coverage.total} have a test
        </span>
      </span>
      <span className="text-[11px] leading-snug text-muted-foreground">
        The {coverage.total} are this app’s wired screens and its backend asks.
        Each sits in one group below, by what its last test found.
      </span>
      <span className="sr-only">
        {groups.map((group) => `${group.count} ${group.label}`).join(', ')}
      </span>
      <span
        aria-hidden="true"
        className="flex h-2 overflow-hidden rounded-full bg-muted"
      >
        {groups.map((group) =>
          group.count && group.id !== 'untested' ? (
            <span
              key={group.id}
              className={cn('h-full', group.dot)}
              style={shareStyle(group.count)}
            />
          ) : group.count ? (
            <span
              key={group.id}
              className="h-full"
              style={shareStyle(group.count)}
            />
          ) : null,
        )}
      </span>
      <span className="grid grid-cols-1 gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        {groups.map((group) => (
          <span
            key={group.id}
            title={group.hint}
            className={cn(
              'flex items-center gap-2',
              group.count === 0 && 'opacity-55',
            )}
          >
            <span
              aria-hidden="true"
              className={cn('size-2 shrink-0 rounded-full', group.dot)}
            />
            <span className="text-muted-foreground">{group.label}</span>
            <span className="ml-auto font-semibold tabular-nums">
              {group.count}
            </span>
          </span>
        ))}
      </span>
    </button>
  );
}

export { IntegrationStatusCoverage };
