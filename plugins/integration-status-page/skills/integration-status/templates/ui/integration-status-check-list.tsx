'use client';

import * as React from 'react';

import { Button } from '__SCOPE__/ui/components/button';
import type { AppReport, CheckReport } from '__SCOPE__/integration-status/types';
import { IntegrationStatusEvidence } from '__SCOPE__/ui/components/integration-status-evidence';
import { IntegrationVerificationBadge } from '__SCOPE__/ui/components/integration-status-badges';
import {
  isActionable,
  isDisagreement,
  isWaitingForFix,
} from '__SCOPE__/integration-status/evidence';

type Filter = 'all' | 'look' | 'waiting' | 'agrees';

/** Which filter chip a check falls under. */
function groupOf(check: CheckReport): Exclude<Filter, 'all'> {
  if (isActionable(check.verdict)) return 'look';
  if (isWaitingForFix(check.verdict)) return 'waiting';
  return 'agrees';
}

const CHIP =
  'inline-flex h-8 shrink-0 items-center justify-center rounded-full border border-border bg-background px-3.5 text-xs leading-none font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:border-ring hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground';

const LABEL =
  'text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase';

interface IntegrationStatusCheckListProps {
  checks: AppReport['checks'];
  unchecked: AppReport['unchecked'];
  /** Search text from the page's search box. */
  query: string;
  today: string;
  /** Jumps to `#ask-<id>` or `#module-<id>`. */
  onOpen: (hash: string) => void;
}

function matches(check: CheckReport, query: string): boolean {
  const term = query.trim().toLowerCase();
  return (
    term === '' ||
    [check.title, check.intent, check.file, ...check.gaps].some((field) =>
      field.toLowerCase().includes(term),
    )
  );
}

function targetHash(check: CheckReport): string {
  return check.target.kind === 'ask'
    ? `ask-${check.target.ask}`
    : `module-${check.target.module}`;
}

/**
 * Every check in one place: what each proves, what it last did and what it
 * leaves unproven, with the ones that call for a change first. Below them,
 * the wired modules and backend asks no check covers yet.
 */
function IntegrationStatusCheckList({
  checks,
  unchecked,
  query,
  today,
  onOpen,
}: IntegrationStatusCheckListProps) {
  const [filter, setFilter] = React.useState<Filter>('all');
  const count = (group: Exclude<Filter, 'all'>): number =>
    checks.filter((check) => groupOf(check) === group).length;
  const shown = [...checks]
    .filter(
      (check) =>
        matches(check, query) &&
        (filter === 'all' || filter === groupOf(check)),
    )
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts the fresh array filter() returns; toSorted() needs the ES2023 lib
    .sort(
      (a, b) =>
        Number(isDisagreement(b.verdict)) - Number(isDisagreement(a.verdict)) ||
        Number(isActionable(b.verdict)) - Number(isActionable(a.verdict)) ||
        Number(isWaitingForFix(b.verdict)) -
          Number(isWaitingForFix(a.verdict)) ||
        a.title.localeCompare(b.title),
    );
  const missing = unchecked.modules.length + unchecked.asks.length;

  return (
    <div className="flex flex-col gap-4">
      <div
        role="group"
        aria-label="Filter checks"
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          aria-pressed={filter === 'all'}
          onClick={() => setFilter('all')}
          className={CHIP}
        >
          All ({checks.length})
        </button>
        <button
          type="button"
          aria-pressed={filter === 'look'}
          onClick={() => setFilter(filter === 'look' ? 'all' : 'look')}
          className={CHIP}
        >
          Needs action now ({count('look')})
        </button>
        <button
          type="button"
          aria-pressed={filter === 'waiting'}
          onClick={() => setFilter(filter === 'waiting' ? 'all' : 'waiting')}
          className={CHIP}
        >
          Fix not on test yet ({count('waiting')})
        </button>
        <button
          type="button"
          aria-pressed={filter === 'agrees'}
          onClick={() => setFilter(filter === 'agrees' ? 'all' : 'agrees')}
          className={CHIP}
        >
          As expected ({count('agrees')})
        </button>
      </div>

      {shown.length ? (
        shown.map((check) => (
          <article
            key={check.id}
            id={`check-${check.id}`}
            aria-labelledby={`check-${check.id}-title`}
            className="flex scroll-mt-4 flex-col gap-3 rounded-xl border border-border bg-card p-4 outline-none target:ring-2 target:ring-ring sm:p-5"
          >
            <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <span className={LABEL}>
                  {check.target.kind === 'ask' ? 'Ask probe' : 'Module smoke'}
                </span>
                <h3
                  id={`check-${check.id}-title`}
                  className="text-base leading-snug font-bold text-balance"
                >
                  <a href={`#check-${check.id}`} className="hover:underline">
                    {check.title}
                  </a>
                </h3>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <IntegrationVerificationBadge check={check} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onOpen(targetHash(check))}
                >
                  {check.target.kind === 'ask'
                    ? 'Open the ask'
                    : 'Open the module'}
                </Button>
              </div>
            </header>
            <IntegrationStatusEvidence check={check} today={today} />
          </article>
        ))
      ) : (
        <p
          role="status"
          className="rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground"
        >
          No checks match.
        </p>
      )}

      {missing ? (
        <section
          aria-labelledby="unchecked-heading"
          className="flex flex-col gap-3 rounded-xl border border-dashed border-border p-4 sm:p-5"
        >
          <div className="flex flex-col gap-1">
            <h3 id="unchecked-heading" className="text-base font-bold">
              No check yet ({missing})
            </h3>
            <p className="text-sm text-muted-foreground">
              These statuses are someone’s word. Nothing will notice if they
              stop being true.
            </p>
          </div>
          {unchecked.modules.length ? (
            <div className="flex flex-col gap-1.5">
              <span className={LABEL}>Wired modules</span>
              <div className="flex flex-wrap gap-1.5">
                {unchecked.modules.map((module) => (
                  <Button
                    key={module.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpen(`module-${module.id}`)}
                    className="h-auto min-h-7 rounded-full px-3 py-1 text-left text-xs whitespace-normal"
                  >
                    {module.name}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
          {unchecked.asks.length ? (
            <div className="flex flex-col gap-1.5">
              <span className={LABEL}>Backend asks</span>
              <div className="flex flex-wrap gap-1.5">
                {unchecked.asks.map((ask) => (
                  <Button
                    key={ask.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => onOpen(`ask-${ask.id}`)}
                    className="h-auto min-h-7 rounded-full px-3 py-1 text-left text-xs whitespace-normal"
                  >
                    {ask.title}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

export { IntegrationStatusCheckList };
