'use client';

import { LayoutGrid, List } from 'lucide-react';
import {
  STATUS_INFO,
  WAITING_INFO,
  explain,
} from '__SCOPE__/integration-status/labels';
import {
  MODULE_STATUSES,
  type ModuleStatus,
  WAITING_ON,
  type WaitingOn,
} from '__SCOPE__/integration-status/types';

export type ModuleView = 'list' | 'grid';
/** A module status, or the modules whose check contradicts their status. */
export type StatusFilter = ModuleStatus | 'disagrees' | null;

/** A filter chip; exposes its state with aria-pressed. */
const CHIP =
  'inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-xs leading-none font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:border-ring hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground';

const TOGGLE =
  'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm';

interface IntegrationStatusViewSwitchProps {
  view: ModuleView;
  onViewChange: (view: ModuleView) => void;
  status: StatusFilter;
  onStatusChange: (status: StatusFilter) => void;
  waiting: WaitingOn | null;
  onWaitingChange: (waiting: WaitingOn | null) => void;
  /** Modules per status, and how many disagree with their check. */
  counts: Record<ModuleStatus, number>;
  total: number;
  disagrees: number;
  /** Modules waiting on each party, for the "what is mine?" filter. */
  waitingCounts: Record<WaitingOn, number>;
}

/**
 * The Modules tab's controls: a tab per status (with its count), a "waiting
 * on" filter so each person can find what is theirs, and the list / grid
 * switch. Every control applies to both views.
 */
function IntegrationStatusViewSwitch({
  view,
  onViewChange,
  status,
  onStatusChange,
  waiting,
  onWaitingChange,
  counts,
  total,
  disagrees,
  waitingCounts,
}: IntegrationStatusViewSwitchProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <fieldset
          aria-label="Filter by status"
          className="m-0 min-w-0 border-0 p-0 flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={status === null}
            onClick={() => onStatusChange(null)}
            className={CHIP}
          >
            All ({total})
          </button>
          {MODULE_STATUSES.map((key) => (
            <button
              key={key}
              type="button"
              title={explain(STATUS_INFO[key])}
              aria-pressed={status === key}
              onClick={() => onStatusChange(status === key ? null : key)}
              className={CHIP}
            >
              {STATUS_INFO[key].label} ({counts[key]})
            </button>
          ))}
          {disagrees ? (
            <button
              type="button"
              aria-pressed={status === 'disagrees'}
              onClick={() =>
                onStatusChange(status === 'disagrees' ? null : 'disagrees')
              }
              className={CHIP}
            >
              Broke or changed ({disagrees})
            </button>
          ) : null}
        </fieldset>
        <fieldset
          aria-label="View"
          className="m-0 min-w-0 border-0 p-0 flex shrink-0 gap-0.5 self-start rounded-lg bg-muted p-0.5"
        >
          <button
            type="button"
            aria-pressed={view === 'list'}
            onClick={() => onViewChange('list')}
            className={TOGGLE}
          >
            <List aria-hidden="true" className="size-3.5" />
            List
          </button>
          <button
            type="button"
            aria-pressed={view === 'grid'}
            onClick={() => onViewChange('grid')}
            className={TOGGLE}
          >
            <LayoutGrid aria-hidden="true" className="size-3.5" />
            Grid
          </button>
        </fieldset>
      </div>
      <fieldset
        aria-label="Filter by who it is waiting on"
        className="m-0 min-w-0 border-0 p-0 flex flex-wrap items-center gap-2"
      >
        <span className="text-xs font-semibold text-muted-foreground">
          Waiting on
        </span>
        {WAITING_ON.map((who) =>
          waitingCounts[who] ? (
            <button
              key={who}
              type="button"
              title={explain(WAITING_INFO[who])}
              aria-pressed={waiting === who}
              onClick={() => onWaitingChange(waiting === who ? null : who)}
              className={CHIP}
            >
              {WAITING_INFO[who].label} ({waitingCounts[who]})
            </button>
          ) : null,
        )}
      </fieldset>
    </div>
  );
}

export { IntegrationStatusViewSwitch };
