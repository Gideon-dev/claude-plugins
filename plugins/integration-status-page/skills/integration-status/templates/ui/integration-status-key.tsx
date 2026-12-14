import * as React from 'react';

import { NotebookTextIcon } from 'lucide-react';
import { IntegrationStatusToolButton } from '__SCOPE__/ui/components/integration-status-tool-button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '__SCOPE__/ui/components/sheet';
import {
  ASK_KINDS,
  ASK_PRIORITIES,
  ASK_STATUSES,
  MODULE_STATUSES,
  STRENGTHS,
  VERDICTS,
  WAITING_ON,
} from '__SCOPE__/integration-status/types';
import {
  ASK_STATUS_INFO,
  KIND_INFO,
  type LabelInfo,
  PRIORITY_INFO,
  STATUS_INFO,
  STRENGTH_INFO,
  VERDICT_INFO,
  VERIFICATION_INFO,
  WAITING_INFO,
} from '__SCOPE__/integration-status/labels';
import {
  IntegrationAskStatusBadge,
  IntegrationPill,
  IntegrationKindBadge,
  IntegrationPriorityBadge,
  IntegrationStatusBadge,
  IntegrationStrengthBadge,
  IntegrationTestBadge,
  IntegrationVerdictBadge,
  IntegrationWaitingChip,
} from '__SCOPE__/ui/components/integration-status-badges';

interface KeyRow {
  id: string;
  info: LabelInfo;
  /** The label drawn the way the page draws it. */
  badge: React.ReactNode;
}

interface KeyGroup {
  title: string;
  /** Shown only once test results are recorded. */
  smoke?: boolean;
  rows: ReadonlyArray<KeyRow>;
}

/** The same groups, in the same order, as the doc's Key section. */
const GROUPS: ReadonlyArray<KeyGroup> = [
  {
    title: 'Module status',
    rows: MODULE_STATUSES.map((status) => ({
      id: status,
      info: STATUS_INFO[status],
      badge: <IntegrationStatusBadge status={status} />,
    })),
  },
  {
    title: 'Ask status',
    rows: ASK_STATUSES.map((status) => ({
      id: status,
      info: ASK_STATUS_INFO[status],
      badge: <IntegrationAskStatusBadge status={status} />,
    })),
  },
  {
    title: 'Waiting on',
    rows: WAITING_ON.map((who) => ({
      id: who,
      info: WAITING_INFO[who],
      badge: <IntegrationWaitingChip who={who} />,
    })),
  },
  {
    title: 'Ask kind',
    rows: ASK_KINDS.map((kind) => ({
      id: kind,
      info: KIND_INFO[kind],
      badge: <IntegrationKindBadge kind={kind} />,
    })),
  },
  {
    title: 'Priority',
    rows: ASK_PRIORITIES.map((priority) => ({
      id: priority,
      info: PRIORITY_INFO[priority],
      badge: <IntegrationPriorityBadge priority={priority} />,
    })),
  },
  {
    title: 'Automated test',
    smoke: true,
    rows: [
      {
        id: 'verified',
        info: VERIFICATION_INFO.verified,
        badge: <IntegrationTestBadge state="verified" />,
      },
      {
        id: 'failing',
        info: VERIFICATION_INFO.failing,
        badge: <IntegrationTestBadge state="failing" />,
      },
      {
        id: 'unverified',
        info: VERIFICATION_INFO.unverified,
        badge: <IntegrationTestBadge state="unverified" />,
      },
      {
        id: 'disagrees',
        info: VERIFICATION_INFO.disagrees,
        badge: (
          <IntegrationPill tone="destructive">
            {VERIFICATION_INFO.disagrees.label}
          </IntegrationPill>
        ),
      },
    ],
  },
  {
    title: 'What the last test found',
    smoke: true,
    rows: VERDICTS.map((verdict) => ({
      id: verdict,
      info: VERDICT_INFO[verdict],
      badge: <IntegrationVerdictBadge verdict={verdict} />,
    })),
  },
  {
    title: 'What a pass proves',
    smoke: true,
    rows: STRENGTHS.map((strength) => ({
      id: strength,
      info: STRENGTH_INFO[strength],
      badge: <IntegrationStrengthBadge strength={strength} />,
    })),
  },
];

/**
 * "How to read this page", behind a notes icon in the page header: every
 * label drawn as it appears on the page, with what it means, who acts on it
 * and what they do next. The badges' tooltips carry the same text.
 */
function IntegrationStatusKey({ smoke }: { smoke: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <IntegrationStatusToolButton label="How to read this page">
          <NotebookTextIcon />
        </IntegrationStatusToolButton>
      </SheetTrigger>
      <SheetContent className="sm:max-w-3xl">
        <SheetHeader className="flex-col items-start gap-1.5">
          <SheetTitle>How to read this page</SheetTitle>
          <SheetDescription>
            Every label as it appears on the page: what it means, who acts on
            it, and what they do next. Hover a label on the page for the same
            text.
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-7 overflow-y-auto border-t border-border px-5 pt-5 pb-8">
          {GROUPS.filter((group) => smoke || !group.smoke).map((group) => (
            <section
              key={group.title}
              aria-label={group.title}
              className="flex flex-col gap-2"
            >
              <h3 className="text-[11px] font-bold tracking-[0.08em] text-muted-foreground uppercase">
                {group.title}
              </h3>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
                  <thead className="bg-muted/50">
                    <tr className="text-xs text-muted-foreground">
                      <th className="w-[26%] px-3 py-2 font-semibold">Label</th>
                      <th className="w-[34%] px-3 py-2 font-semibold">
                        Meaning
                      </th>
                      <th className="w-[18%] px-3 py-2 font-semibold">
                        Who acts
                      </th>
                      <th className="px-3 py-2 font-semibold">Next step</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-border align-top"
                      >
                        <td className="px-3 py-2.5">{row.badge}</td>
                        <td className="px-3 py-2.5 leading-snug text-muted-foreground">
                          {row.info.meaning}
                        </td>
                        <td className="px-3 py-2.5 leading-snug">
                          {row.info.owner}
                        </td>
                        <td className="px-3 py-2.5 leading-snug text-muted-foreground">
                          {row.info.next}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export { IntegrationStatusKey };
