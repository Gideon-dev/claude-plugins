'use client';

import * as React from 'react';

import { ScrollTextIcon } from 'lucide-react';
import { VERDICT_INFO } from '__SCOPE__/integration-status/labels';
import type { RunChange } from '__SCOPE__/integration-status/types';
import {
  isActionable,
  isDisagreement,
} from '__SCOPE__/integration-status/evidence';
import { IntegrationVerdictBadge } from '__SCOPE__/ui/components/integration-status-badges';
import { IntegrationStatusToolButton } from '__SCOPE__/ui/components/integration-status-tool-button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '__SCOPE__/ui/components/sheet';

type Group = 'broke' | 'update' | 'expected';

const GROUPS: ReadonlyArray<{ id: Group; title: string; hint: string }> = [
  {
    id: 'broke',
    title: 'Broke or changed',
    hint: 'The result contradicts the status. Look at these first.',
  },
  {
    id: 'update',
    title: 'Ready for a status change',
    hint: 'Good news the data does not show yet.',
  },
  {
    id: 'expected',
    title: 'As expected',
    hint: 'The result flipped, but the status already allows it.',
  },
];

function groupOf(change: RunChange): Group {
  if (isDisagreement(change.verdict)) return 'broke';
  if (isActionable(change.verdict)) return 'update';
  return 'expected';
}

function result(outcome: RunChange['outcome']): string {
  return outcome === 'passed' ? 'passes' : 'fails';
}

/**
 * The last smoke run's log, behind an icon in the page header: what the run
 * on this machine found that the recorded results do not show yet. Each
 * entry links to its module or ask.
 */
function IntegrationStatusLogs({
  changes,
  onOpen,
}: {
  changes: ReadonlyArray<RunChange>;
  /** Opens a module or ask on the page, by its anchor. */
  onOpen: (anchor: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  // The entry to open once the panel has closed (the page is scroll-locked
  // while it is open). Focus then stays put instead of returning to the
  // header button, which would scroll the page back to the top.
  const pending = React.useRef<string | null>(null);
  const broke = changes.filter((change) => groupOf(change) === 'broke').length;
  const runDate = changes.reduce(
    (latest, change) => (change.date > latest ? change.date : latest),
    '',
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <IntegrationStatusToolButton
          label="Logs: the last test run"
          count={changes.length}
          alert={broke > 0}
        >
          <ScrollTextIcon />
        </IntegrationStatusToolButton>
      </SheetTrigger>
      <SheetContent
        className="sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          const anchor = pending.current;
          pending.current = null;
          if (anchor === null) return;
          event.preventDefault();
          onOpen(anchor);
        }}
      >
        <SheetHeader className="flex-col items-start gap-1.5">
          <SheetTitle>Last test run</SheetTitle>
          <SheetDescription>
            {changes.length
              ? `What the last run on this machine${runDate ? ` (${runDate})` : ''} found that the recorded results don’t show yet: ${changes.length} ${changes.length === 1 ? 'change' : 'changes'}${broke ? `, ${broke} broke or changed` : ''}. Nothing in the data has changed.`
              : 'The last run on this machine matches the recorded results.'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto border-t border-border px-5 pt-5 pb-6">
          {changes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing to show. Run <code>pnpm status:smoke</code> to check
              again.
            </p>
          ) : (
            GROUPS.map((group) => {
              const entries = changes.filter(
                (change) => groupOf(change) === group.id,
              );
              if (entries.length === 0) return null;
              return (
                <section
                  key={group.id}
                  aria-label={group.title}
                  className="flex flex-col gap-2"
                >
                  <div>
                    <h3 className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">
                      {group.title} ({entries.length})
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {group.hint}
                    </p>
                  </div>
                  <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                    {entries.map((change) => (
                      <li key={change.id} className="flex flex-col gap-1.5 p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {change.verdict ? (
                            <IntegrationVerdictBadge verdict={change.verdict} />
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              pending.current = change.anchor;
                              setOpen(false);
                            }}
                            className="text-left text-sm font-semibold hover:underline focus-visible:underline focus-visible:outline-none"
                          >
                            {change.title}
                          </button>
                        </div>
                        <p className="text-xs leading-snug text-muted-foreground">
                          Now {result(change.outcome)}
                          {change.recorded
                            ? ` · recorded as ${change.recorded.outcome} on ${change.recorded.date}`
                            : ' · never recorded'}
                          {change.verdict &&
                          VERDICT_INFO[change.verdict].next !== 'Nothing'
                            ? ` · Next: ${VERDICT_INFO[change.verdict].next}.`
                            : null}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })
          )}
        </div>

        {changes.length ? (
          <p className="border-t border-border px-5 py-4 text-xs leading-relaxed text-muted-foreground">
            To keep these results: change the statuses they call for, then run{' '}
            <code className="font-mono text-foreground">
              pnpm status:smoke --record
            </code>{' '}
            and{' '}
            <code className="font-mono text-foreground">pnpm status:doc</code>.
            A run that failed for the wrong reason (sign-in, a server that was
            down) says nothing about the status: fix that and run again.
          </p>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

export { IntegrationStatusLogs };
