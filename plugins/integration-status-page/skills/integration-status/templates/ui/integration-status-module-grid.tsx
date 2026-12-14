'use client';

import { ChevronDown } from 'lucide-react';
import { cn } from '__SCOPE__/ui/lib/utils';
import type {
  ReportAsk,
  ReportModule,
} from '__SCOPE__/integration-status/types';
import { IntegrationStatusModuleDetail } from '__SCOPE__/ui/components/integration-status-module-detail';
import {
  IntegrationStatusBadge,
  IntegrationVerificationBadge,
  IntegrationWaitingChips,
} from '__SCOPE__/ui/components/integration-status-badges';

interface IntegrationStatusModuleGridProps {
  modules: ReadonlyArray<ReportModule>;
  asks: ReadonlyMap<string, ReportAsk>;
  /** Expanded module ids (controlled, so a link can open one). */
  open: ReadonlyArray<string>;
  onOpenChange: (open: string[]) => void;
  onOpenAsk: (askId: string) => void;
  smoke: boolean;
  today: string;
}

/**
 * The same modules as cards: one per module, the status at a glance. A card
 * opens in place, across the full row, into the detail the list shows.
 */
function IntegrationStatusModuleGrid({
  modules,
  asks,
  open,
  onOpenChange,
  onOpenAsk,
  smoke,
  today,
}: IntegrationStatusModuleGridProps) {
  function toggle(id: string): void {
    onOpenChange(
      open.includes(id) ? open.filter((other) => other !== id) : [...open, id],
    );
  }

  return (
    <ul className="grid grid-flow-row-dense gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {modules.map((module) => {
        const expanded = open.includes(module.id);
        const wired =
          module.status === 'connected' || module.status === 'partial';
        const held = (module.asks ?? []).filter((id) => asks.has(id)).length;
        return (
          <li
            key={module.id}
            id={`module-${module.id}`}
            className={cn(
              'flex scroll-mt-4 flex-col rounded-xl border border-border bg-card',
              expanded && 'sm:col-span-2 lg:col-span-3',
            )}
          >
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={`module-${module.id}-detail`}
              onClick={() => toggle(module.id)}
              className="flex h-full flex-col gap-3 rounded-xl p-4 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">
                  {module.area}
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'size-4 shrink-0 text-muted-foreground transition-transform',
                    expanded && 'rotate-180',
                  )}
                />
              </span>
              <span className="leading-snug font-semibold text-balance">
                {module.name}
              </span>
              <span className="mt-auto flex flex-wrap items-center gap-1.5">
                <IntegrationStatusBadge status={module.status} />
                {smoke && wired ? (
                  <IntegrationVerificationBadge check={module.check} />
                ) : null}
              </span>
              {module.waitingOn.length || held ? (
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  {module.waitingOn.length ? (
                    <>
                      <span>Waiting on</span>
                      <IntegrationWaitingChips waitingOn={module.waitingOn} />
                    </>
                  ) : null}
                  {held ? (
                    <span>
                      {held} {held === 1 ? 'ask' : 'asks'}
                    </span>
                  ) : null}
                </span>
              ) : null}
            </button>
            {expanded ? (
              <div
                id={`module-${module.id}-detail`}
                className="border-t border-border p-4"
              >
                <IntegrationStatusModuleDetail
                  module={module}
                  asks={asks}
                  onOpenAsk={onOpenAsk}
                  smoke={smoke}
                  today={today}
                />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export { IntegrationStatusModuleGrid };
