import { cn } from '__SCOPE__/ui/lib/utils';
import { Check, Minus, X } from 'lucide-react';
import { VERDICT_INFO } from '__SCOPE__/integration-status/labels';
import type { CheckReport, CheckStep } from '__SCOPE__/integration-status/types';
import { IntegrationStatusText } from '__SCOPE__/ui/components/integration-status-text';
import { IntegrationStrengthBadge } from '__SCOPE__/ui/components/integration-status-badges';
import {
  STALE_AFTER_DAYS,
  daysBetween,
  isDisagreement,
} from '__SCOPE__/integration-status/evidence';

const LABEL =
  'text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase';

/** What the status at the time of the run led the test to expect. */
function expectation(check: CheckReport): string {
  const result = check.outcome === 'passed' ? 'It passed.' : 'It failed.';
  if (check.target.kind === 'ask') {
    if (check.statusAtRun === 'open') {
      return `The ask is open, so this test is expected to fail until the backend fixes it. ${result}`;
    }
    if (check.statusAtRun === 'claimed') {
      return `The backend says this is fixed, so the test ran to confirm it on the test backend. ${result}`;
    }
    return `The ask is fixed, so this test must keep passing. ${result}`;
  }
  if (check.statusAtRun === 'connected') {
    return `The screen is connected, so this test must keep passing. ${result}`;
  }
  return `The screen is partly connected, so the test ran to see whether more of it works now. ${result}`;
}

function Mark({ outcome }: { outcome: CheckStep['outcome'] }) {
  if (outcome === 'skipped') {
    return (
      <Minus
        aria-label="Not tried"
        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground"
      />
    );
  }
  return outcome === 'passed' ? (
    <Check
      aria-label="Passed"
      className="mt-0.5 size-3.5 shrink-0 text-success"
    />
  ) : (
    <X
      aria-label="Failed"
      className="mt-0.5 size-3.5 shrink-0 text-destructive"
    />
  );
}

/**
 * One check, explained: what a pass proves, what it did, what came back,
 * what it means for the status, and what it does not prove (the author's
 * gaps, then the critique derived from the record). No headers, tokens or
 * bodies are ever in the record.
 */
function IntegrationStatusEvidence({
  check,
  today,
  className,
}: {
  check: CheckReport;
  /** YYYY-MM-DD, from the server, to say how old the evidence is. */
  today: string;
  className?: string;
}) {
  const age = daysBetween(check.date, today);
  const warnings = [
    ...check.warnings,
    ...(age > STALE_AFTER_DAYS
      ? [`Last run ${age} days ago. The test backend may have changed since.`]
      : []),
  ];
  const info = check.verdict ? VERDICT_INFO[check.verdict] : null;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border bg-background p-3 text-sm sm:p-4',
        isDisagreement(check.verdict) && 'border-destructive/50',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className={LABEL}>Check</span>
        <IntegrationStrengthBadge strength={check.strength} />
        <span className="font-mono text-xs text-muted-foreground">
          {check.date}
          {check.commit ? ` · ${check.commit}` : null}
        </span>
      </div>

      <p className="leading-relaxed">
        <span className="font-semibold">What it checks: </span>
        <IntegrationStatusText text={check.intent} />
      </p>

      <p className="leading-relaxed text-muted-foreground">
        {expectation(check)}
        {info ? (
          <>
            {' '}
            <span
              className={cn(
                'font-semibold',
                isDisagreement(check.verdict)
                  ? 'text-destructive'
                  : 'text-foreground',
              )}
            >
              {info.label}.
            </span>{' '}
            {info.next === 'Nothing' ? null : `Next: ${info.next}.`}
          </>
        ) : null}
      </p>

      {check.failure ? (
        <p className="rounded-md bg-muted px-2.5 py-2 font-mono text-xs break-words">
          {check.failure}
        </p>
      ) : null}

      {check.steps.length ? (
        <div className="flex flex-col gap-1.5">
          <span className={LABEL}>Steps</span>
          <ol className="flex flex-col gap-1">
            {check.steps.map((step) => (
              <li key={step.title} className="flex gap-2 leading-snug">
                <Mark outcome={step.outcome} />
                <span className="min-w-0">
                  {step.title}
                  {step.note ? (
                    <span className="block text-xs text-muted-foreground">
                      {step.note}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {check.requests.length ? (
        <div className="flex flex-col gap-1.5">
          <span className={LABEL}>Requests</span>
          <ul className="flex flex-col gap-1 font-mono text-xs">
            {check.requests.map((request, index) => (
              <li
                // Requests can repeat; their order is fixed for a record.
                // oxlint-disable-next-line react/no-array-index-key
                key={index}
                className="flex flex-wrap gap-x-2"
              >
                <span className="font-bold">{request.method}</span>
                <span className="break-all">{request.path}</span>
                <span
                  className={
                    request.status >= 400 ? 'text-destructive' : 'text-success'
                  }
                >
                  → {request.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {check.gaps.length ? (
        <div className="flex flex-col gap-1.5">
          <span className={LABEL}>Not covered by this test</span>
          <ul className="flex list-disc flex-col gap-1 pl-5 leading-snug">
            {check.gaps.map((gap) => (
              <li key={gap}>
                <IntegrationStatusText text={gap} />
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {warnings.length ? (
        <div className="flex flex-col gap-1.5">
          <span className={LABEL}>Worth knowing</span>
          <ul className="flex list-disc flex-col gap-1 pl-5 leading-snug text-warning">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <details className="group">
        <summary className="cursor-pointer text-xs font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Show the check’s code{' '}
          <code className="font-mono font-normal">{check.file}</code>
        </summary>
        <pre className="mt-2 max-h-96 overflow-auto rounded-md bg-muted p-3 font-mono text-xs leading-relaxed">
          {check.source}
        </pre>
      </details>
    </div>
  );
}

export { IntegrationStatusEvidence };
