'use client';

import * as React from 'react';

import { cn } from '__SCOPE__/ui/lib/utils';
import { Button } from '__SCOPE__/ui/components/button';
import { Check, Copy, Minus, Square, X } from 'lucide-react';
import { IntegrationStatusText } from '__SCOPE__/ui/components/integration-status-text';
import type {
  AskLink,
  Criterion,
  ReportAsk,
} from '__SCOPE__/integration-status/types';
import { IntegrationStatusEvidence } from '__SCOPE__/ui/components/integration-status-evidence';
import {
  APP_NAMES,
  ASK_STATUS_INFO,
  checklistByHand,
} from '__SCOPE__/integration-status/labels';
import {
  IntegrationAskBadges,
  IntegrationVerificationBadge,
  IntegrationWaitingChips,
} from '__SCOPE__/ui/components/integration-status-badges';

/**
 * The ask as plain text, ready to paste into a chat or a ticket. When a
 * probe exists, its requests and what came back go along as the repro.
 */
function askText(ask: ReportAsk): string {
  const { check } = ask;
  return [
    ask.title,
    `Where: ${ask.where.join(', ')}`,
    `What: ${ask.what}`,
    `Why: ${ask.why}`,
    ...(ask.details ?? []).map((detail) => `- ${detail}`),
    ...(ask.criteria.length
      ? [
          '',
          'Done when:',
          ...ask.criteria.map((item) =>
            check
              ? `${CRITERION_TEXT[item.result]} ${item.text}${item.note ? ` (${item.note})` : ''}`
              : `[ ] ${item.text}`,
          ),
        ]
      : []),
    ...(ask.dependsOnAsks.length
      ? [
          `Depends on: ${ask.dependsOnAsks.map((other) => other.title).join('; ')}`,
        ]
      : []),
    ...(ask.history?.length
      ? [
          '',
          'History:',
          ...ask.history.map((event) => `- ${event.date}: ${event.text}`),
        ]
      : []),
    ...(check
      ? [
          '',
          `Repro (probe ${check.file}, last run ${check.date}: ${check.outcome}):`,
          ...check.requests.map(
            (request) =>
              `- ${request.method} ${request.path} -> ${request.status}`,
          ),
          ...(check.failure ? [`Result: ${check.failure}`] : []),
        ]
      : []),
  ].join('\n');
}

const LABEL =
  'text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase';

const CRITERION_TEXT: Record<Criterion['result'], string> = {
  met: '[met]',
  'not-met': '[not met]',
  'not-tried': '[not tried]',
};

/**
 * One checklist item with its mark from the probe's last run, or an empty
 * box when no probe ticks it (`byHand`).
 */
function CriterionItem({ item, byHand }: { item: Criterion; byHand: boolean }) {
  return (
    <li className="flex gap-2 leading-snug">
      {byHand ? (
        <Square
          aria-label="Not ticked yet"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        />
      ) : item.result === 'met' ? (
        <Check
          aria-label="Met"
          className="mt-0.5 size-4 shrink-0 text-success"
        />
      ) : item.result === 'not-met' ? (
        <X
          aria-label="Not met"
          className="mt-0.5 size-4 shrink-0 text-destructive"
        />
      ) : (
        <Minus
          aria-label="Not tried"
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
        />
      )}
      <span className="min-w-0">
        <IntegrationStatusText text={item.text} />
        {item.note ? (
          <span className="block text-xs text-muted-foreground">
            {item.note}
          </span>
        ) : null}
      </span>
    </li>
  );
}

/** Other asks, as links to their cards. */
function AskLinks({ links }: { links: ReadonlyArray<AskLink> }) {
  return (
    <ul className="flex flex-col gap-1">
      {links.map((link) => (
        <li key={link.id} className="leading-snug">
          <a href={`#ask-${link.id}`} className="hover:underline">
            {link.title}
          </a>{' '}
          <span className="text-xs text-muted-foreground">
            ({ASK_STATUS_INFO[link.status].label.toLowerCase()})
          </span>
        </li>
      ))}
    </ul>
  );
}

interface IntegrationStatusAskCardProps extends React.ComponentProps<'article'> {
  ask: ReportAsk;
  /** Opens a module on the Modules tab. */
  onOpenModule: (moduleId: string) => void;
  /** True once evidence is recorded: say when a backend ask has no probe. */
  smoke: boolean;
  today: string;
}

/**
 * One ask: where, what and why, who has the next move, the modules it holds
 * up here, the other apps it touches and, when it has one, its probe.
 * `id="ask-<id>"` makes it linkable; `target:` rings it when the link is
 * opened.
 */
function IntegrationStatusAskCard({
  ask,
  onOpenModule,
  smoke,
  today,
  className,
  ...props
}: IntegrationStatusAskCardProps) {
  const [copied, setCopied] = React.useState(false);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(askText(ask));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard refused (insecure origin): the text stays selectable.
    }
  }

  return (
    <article
      id={`ask-${ask.id}`}
      aria-labelledby={`ask-${ask.id}-title`}
      className={cn(
        'flex scroll-mt-4 flex-col gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground outline-none target:ring-2 target:ring-ring sm:p-5',
        className,
      )}
      {...props}
    >
      <header className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <IntegrationAskBadges
            priority={ask.priority}
            kind={ask.kind}
            product={ask.audience === 'product'}
            status={ask.status}
          />
          <h3
            id={`ask-${ask.id}-title`}
            className="text-base leading-snug font-bold text-balance"
          >
            <a href={`#ask-${ask.id}`} className="hover:underline">
              {ask.title}
            </a>
          </h3>
          {ask.waitingOn.length ? (
            <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              Waiting on
              <IntegrationWaitingChips waitingOn={ask.waitingOn} />
            </span>
          ) : null}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copy()}
          className="shrink-0 self-start"
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy ask'}
        </Button>
      </header>

      <dl className="grid gap-3 text-sm sm:grid-cols-[88px_minmax(0,1fr)] sm:gap-x-4">
        <dt className={LABEL}>Where</dt>
        <dd className="flex min-w-0 flex-wrap gap-1.5">
          {ask.where.map((place) => (
            <code
              key={place}
              className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs break-all text-foreground"
            >
              {place}
            </code>
          ))}
        </dd>
        <dt className={LABEL}>What</dt>
        <dd className="min-w-0 leading-relaxed">
          <IntegrationStatusText text={ask.what} />
        </dd>
        <dt className={LABEL}>Why</dt>
        <dd className="min-w-0 leading-relaxed text-muted-foreground">
          <IntegrationStatusText text={ask.why} />
          {ask.details?.length ? (
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
              {ask.details.map((detail) => (
                <li key={detail}>
                  <IntegrationStatusText text={detail} />
                </li>
              ))}
            </ul>
          ) : null}
        </dd>
        {ask.criteria.length ? (
          <>
            <dt className={LABEL}>Done when</dt>
            <dd className="flex min-w-0 flex-col gap-1.5">
              <span className="text-xs text-muted-foreground">
                {ask.check
                  ? `${ask.criteria.filter((item) => item.result === 'met').length} of ${ask.criteria.length} met in the last probe run (${ask.check.date})`
                  : checklistByHand(ask.audience).replace(/^./, (first) =>
                      first.toUpperCase(),
                    )}
              </span>
              <ul className="flex flex-col gap-1.5">
                {ask.criteria.map((item) => (
                  <CriterionItem
                    key={item.text}
                    item={item}
                    byHand={!ask.check}
                  />
                ))}
              </ul>
            </dd>
          </>
        ) : null}
        {ask.dependsOnAsks.length ? (
          <>
            <dt className={LABEL}>Depends on</dt>
            <dd className="min-w-0">
              <AskLinks links={ask.dependsOnAsks} />
            </dd>
          </>
        ) : null}
        {ask.waitingOnThis.length ? (
          <>
            <dt className={LABEL}>Waiting on this</dt>
            <dd className="min-w-0">
              <AskLinks links={ask.waitingOnThis} />
            </dd>
          </>
        ) : null}
        {ask.history?.length ? (
          <>
            <dt className={LABEL}>History</dt>
            <dd className="min-w-0">
              <ol className="flex flex-col gap-1.5">
                {ask.history.map((event) => (
                  <li
                    key={`${event.date}-${event.text}`}
                    className="flex gap-3 leading-snug"
                  >
                    <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                      {event.date}
                    </span>
                    <span className="min-w-0">
                      <IntegrationStatusText text={event.text} />
                    </span>
                  </li>
                ))}
              </ol>
            </dd>
          </>
        ) : null}
        {ask.answer ? (
          <>
            <dt className={LABEL}>Answer</dt>
            <dd className="min-w-0 leading-relaxed">
              <IntegrationStatusText text={ask.answer} />
            </dd>
          </>
        ) : null}
        {ask.modules.length ? (
          <>
            <dt className={LABEL}>
              {ask.status === 'fixed' ? 'Touched' : 'Holds up'}
            </dt>
            <dd className="flex min-w-0 flex-wrap gap-1.5">
              {ask.modules.map((module) => (
                <Button
                  key={module.id}
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenModule(module.id)}
                  className="h-7 rounded-full px-3 text-xs"
                >
                  {module.name}
                </Button>
              ))}
            </dd>
          </>
        ) : null}
      </dl>

      {ask.check ? (
        <details className="group flex flex-col" open={ask.status !== 'fixed'}>
          <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            Probe
            <IntegrationVerificationBadge check={ask.check} />
          </summary>
          <IntegrationStatusEvidence
            check={ask.check}
            today={today}
            className="mt-3"
          />
        </details>
      ) : smoke && ask.audience === 'backend' && ask.status !== 'fixed' ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-sm text-muted-foreground">
          No probe yet. Nothing will notice when the backend fixes this.
        </p>
      ) : null}

      <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
        <span>
          Logged {ask.logged}
          {ask.claimed ? ` · claimed fixed ${ask.claimed}` : null}
          {ask.fixed ? ` · fixed ${ask.fixed}` : null}
        </span>
        {ask.otherApps.length ? (
          <span>
            Also affects {ask.otherApps.map((id) => APP_NAMES[id]).join(', ')}
          </span>
        ) : null}
      </footer>
    </article>
  );
}

export { IntegrationStatusAskCard };
