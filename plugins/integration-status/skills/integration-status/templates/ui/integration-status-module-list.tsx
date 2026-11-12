'use client';

import { Button } from '__SCOPE__/ui/components/button';
import type { Module, ReportAsk } from '__SCOPE__/integration-status/types';
import { IntegrationStatusText } from '__SCOPE__/ui/components/integration-status-text';
import { IntegrationStatusBadge } from '__SCOPE__/ui/components/integration-status-badges';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '__SCOPE__/ui/components/accordion';

const LABEL =
  'text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase';

interface IntegrationStatusModuleListProps {
  modules: ReadonlyArray<Module>;
  /** Open asks by id, for titles on the "Blocked by" buttons. */
  asks: ReadonlyMap<string, ReportAsk>;
  /** Expanded module ids (controlled, so a link can open one). */
  open: ReadonlyArray<string>;
  onOpenChange: (open: string[]) => void;
  /** Shows an ask on the Asks tab. */
  onOpenAsk: (askId: string) => void;
}

function CodeList({ items }: { items: ReadonlyArray<string> }) {
  return items.length ? (
    items.map((item) => (
      <code
        key={item}
        className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs break-all"
      >
        {item}
      </code>
    ))
  ) : (
    <span className="text-muted-foreground">None</span>
  );
}

/** Modules grouped by area; each expands to its routes, endpoints and asks. */
function IntegrationStatusModuleList({
  modules,
  asks,
  open,
  onOpenChange,
  onOpenAsk,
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
                const blocking = (module.asks ?? []).flatMap((id) => {
                  const ask = asks.get(id);
                  return ask ? [ask] : [];
                });
                return (
                  <AccordionItem
                    key={module.id}
                    value={module.id}
                    id={`module-${module.id}`}
                    className="scroll-mt-4"
                  >
                    <AccordionTrigger className="items-center gap-3 py-3.5 hover:no-underline">
                      <span className="flex min-w-0 flex-1 flex-col gap-1 text-left sm:flex-row sm:items-center sm:gap-3">
                        <span className="min-w-0 font-semibold">
                          {module.name}
                        </span>
                        {blocking.length ? (
                          <span className="text-xs font-normal text-muted-foreground">
                            {blocking.length} open{' '}
                            {blocking.length === 1 ? 'ask' : 'asks'}
                          </span>
                        ) : null}
                      </span>
                      <IntegrationStatusBadge status={module.status} />
                    </AccordionTrigger>
                    <AccordionContent>
                      <dl className="grid gap-3 pb-1 text-sm sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-x-4">
                        <dt className={LABEL}>Note</dt>
                        <dd className="min-w-0 leading-relaxed">
                          <IntegrationStatusText text={module.note} />
                        </dd>
                        <dt className={LABEL}>Routes</dt>
                        <dd className="flex min-w-0 flex-wrap gap-1.5">
                          <CodeList items={module.routes} />
                        </dd>
                        <dt className={LABEL}>Endpoints</dt>
                        <dd className="flex min-w-0 flex-wrap gap-1.5">
                          <CodeList items={module.endpoints} />
                        </dd>
                        {blocking.length ? (
                          <>
                            <dt className={LABEL}>Blocked by</dt>
                            <dd className="flex min-w-0 flex-wrap gap-1.5">
                              {blocking.map((ask) => (
                                <Button
                                  key={ask.id}
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => onOpenAsk(ask.id)}
                                  className="h-auto min-h-7 rounded-full px-3 py-1 text-left text-xs whitespace-normal"
                                >
                                  {ask.title}
                                </Button>
                              ))}
                            </dd>
                          </>
                        ) : null}
                      </dl>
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
