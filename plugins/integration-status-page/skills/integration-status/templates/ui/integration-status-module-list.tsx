'use client';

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
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '__SCOPE__/ui/components/accordion';

const LABEL =
  'text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase';

interface IntegrationStatusModuleListProps {
  modules: ReadonlyArray<ReportModule>;
  /** Unfixed asks by id, for titles on the "Held up by" buttons. */
  asks: ReadonlyMap<string, ReportAsk>;
  /** Expanded module ids (controlled, so a link can open one). */
  open: ReadonlyArray<string>;
  onOpenChange: (open: string[]) => void;
  /** Shows an ask on the Asks tab. */
  onOpenAsk: (askId: string) => void;
  smoke: boolean;
  today: string;
}

/** Modules grouped by area; each expands to its detail and its check. */
function IntegrationStatusModuleList({
  modules,
  asks,
  open,
  onOpenChange,
  onOpenAsk,
  smoke,
  today,
}: IntegrationStatusModuleListProps) {
  const areas = [...new Set(modules.map((module) => module.area))];

  return (
    <div className="flex flex-col gap-6">
      {areas.map((area) => (
        <section key={area} aria-label={area} className="flex flex-col gap-2">
          <h3 className={LABEL}>{area}</h3>
          <Accordion
            type="multiple"
            value={[...open]}
            onValueChange={onOpenChange}
            className="rounded-xl border border-border bg-card px-4"
          >
            {modules
              .filter((module) => module.area === area)
              .map((module) => {
                const wired =
                  module.status === 'connected' || module.status === 'partial';
                return (
                  <AccordionItem
                    key={module.id}
                    value={module.id}
                    id={`module-${module.id}`}
                    className="scroll-mt-4"
                  >
                    <AccordionTrigger className="items-center gap-3 py-3.5 hover:no-underline">
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5 text-left sm:flex-row sm:items-center sm:gap-3">
                        <span className="min-w-0 font-semibold">
                          {module.name}
                        </span>
                        <IntegrationWaitingChips waitingOn={module.waitingOn} />
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
                        {smoke && wired ? (
                          <IntegrationVerificationBadge check={module.check} />
                        ) : null}
                        <IntegrationStatusBadge status={module.status} />
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-4">
                      <IntegrationStatusModuleDetail
                        module={module}
                        asks={asks}
                        onOpenAsk={onOpenAsk}
                        smoke={smoke}
                        today={today}
                      />
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
          </Accordion>
        </section>
      ))}
    </div>
  );
}

export { IntegrationStatusModuleList };
