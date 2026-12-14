import { Button } from '__SCOPE__/ui/components/button';
import { WAITING_INFO } from '__SCOPE__/integration-status/labels';
import type {
  ReportAsk,
  ReportModule,
} from '__SCOPE__/integration-status/types';
import { IntegrationStatusText } from '__SCOPE__/ui/components/integration-status-text';
import { IntegrationStatusEvidence } from '__SCOPE__/ui/components/integration-status-evidence';

const LABEL =
  'text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase';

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

interface IntegrationStatusModuleDetailProps {
  module: ReportModule;
  /** Unfixed asks by id, for titles on the "Held up by" buttons. */
  asks: ReadonlyMap<string, ReportAsk>;
  /** Shows an ask on the Asks tab. */
  onOpenAsk: (askId: string) => void;
  /** True once evidence is recorded: say when a wired module has no check. */
  smoke: boolean;
  today: string;
}

/**
 * Everything about one module: its note, what is pending and for whom, its
 * routes and endpoints, the asks holding it up, and its check. The list and
 * the grid both render this, so the two views cannot disagree.
 */
function IntegrationStatusModuleDetail({
  module,
  asks,
  onOpenAsk,
  smoke,
  today,
}: IntegrationStatusModuleDetailProps) {
  const holding = (module.asks ?? []).flatMap((id) => {
    const ask = asks.get(id);
    return ask ? [ask] : [];
  });
  const wired = module.status === 'connected' || module.status === 'partial';

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-3 text-sm sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-x-4">
        <dt className={LABEL}>Note</dt>
        <dd className="min-w-0 leading-relaxed">
          <IntegrationStatusText text={module.note} />
        </dd>
        {module.pending?.length ? (
          <>
            <dt className={LABEL}>Pending</dt>
            <dd className="min-w-0">
              <ul className="flex flex-col gap-1.5">
                {module.pending.map((item) => (
                  <li key={item.what} className="flex gap-2 leading-snug">
                    <span className="mt-px shrink-0 rounded-md border border-border px-1.5 py-0.5 text-[11px] leading-none font-semibold text-muted-foreground">
                      {WAITING_INFO[item.owner].label}
                    </span>
                    <span>
                      <IntegrationStatusText text={item.what} />
                    </span>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        ) : null}
        <dt className={LABEL}>Routes</dt>
        <dd className="flex min-w-0 flex-wrap gap-1.5">
          <CodeList items={module.routes} />
        </dd>
        <dt className={LABEL}>Endpoints</dt>
        <dd className="flex min-w-0 flex-wrap gap-1.5">
          <CodeList items={module.endpoints} />
        </dd>
        {holding.length ? (
          <>
            <dt className={LABEL}>Held up by</dt>
            <dd className="flex min-w-0 flex-wrap gap-1.5">
              {holding.map((ask) => (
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
      {module.check ? (
        <IntegrationStatusEvidence check={module.check} today={today} />
      ) : smoke && wired ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">
          No check covers this module. Its status is someone’s word until a
          smoke is written for it.
        </p>
      ) : null}
    </div>
  );
}

export { IntegrationStatusModuleDetail };
