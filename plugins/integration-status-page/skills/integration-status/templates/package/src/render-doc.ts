import { ASKS } from './data/asks';
import { EVIDENCE } from './data/evidence';
import {
  checkId,
  isActionable,
  isWaitingForFix,
  testState,
} from './evidence';
import {
  APPS,
  UPDATED,
  allChecks,
  appsOf,
  countStatuses,
  criteriaOf,
  validate,
  waitingOnAsk,
  waitingOnModule,
} from './report';
import {
  ASK_STATUS_INFO,
  KEY_GROUPS,
  KIND_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  VERDICT_INFO,
  VERIFICATION_INFO,
  WAITING_LABELS,
  checklistByHand,
} from './labels';
import {
  APP_IDS,
  ASK_PRIORITIES,
  type AppId,
  type Ask,
  type CheckReport,
  MODULE_STATUSES,
  type Module,
} from './types';

/*
 * Renders docs/api-integration-status.md from the data. Prettier formats the
 * result (tables aligned) before it is written or compared. Only committed
 * data goes in, so the same data always gives the same doc.
 */

function cell(text: string): string {
  return text.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function code(items: ReadonlyArray<string>): string {
  return items.map((item) => `\`${item}\``).join(', ');
}

function askLink(id: string): string {
  const ask = ASKS.find((candidate) => candidate.id === id);
  return ask ? `[${ask.title}](#ask-${id})` : id;
}

function verified(check: CheckReport | undefined): string {
  if (!check) return VERIFICATION_INFO.unverified.label;
  const state = testState(check);
  if (state === 'failing') {
    return `${VERIFICATION_INFO.failing.label} (${check.date})`;
  }
  if (state !== 'passing' && check.verdict) {
    return `${VERDICT_INFO[check.verdict].label} (${check.date})`;
  }
  return `${VERIFICATION_INFO.verified.label} (${check.date})`;
}

function renderApps(checks: ReadonlyMap<string, CheckReport>): string[] {
  const smoke = EVIDENCE.length > 0;
  const lines: string[] = [];

  function moduleRow(appId: AppId, module: Module): string {
    const wired = module.status === 'connected' || module.status === 'partial';
    const check = checks.get(
      checkId({ kind: 'module', app: appId, module: module.id }),
    );
    const note = [
      module.note,
      ...(module.pending ?? []).map(
        (item) => `Pending (${WAITING_LABELS[item.owner]}): ${item.what}`,
      ),
    ].join(' ');
    const cells = [
      cell(module.name),
      STATUS_LABELS[module.status],
      waitingOnModule(module)
        .map((who) => WAITING_LABELS[who])
        .join(', ') || '—',
      ...(smoke ? [wired ? verified(check) : '—'] : []),
      cell(code(module.routes)),
      cell(note),
      cell((module.asks ?? []).map(askLink).join(', ') || '—'),
    ];
    return `| ${cells.join(' | ')} |`;
  }

  const head = [
    'Module',
    'Status',
    'Waiting on',
    ...(smoke ? ['Test'] : []),
    'Routes',
    'Note',
    'Asks',
  ];
  for (const id of APP_IDS) {
    const app = APPS[id];
    lines.push(
      `## ${app.name}`,
      '',
      `${app.summary} Dev port ${app.port}.`,
      '',
    );
    const areas = [...new Set(app.modules.map((module) => module.area))];
    for (const area of areas) {
      lines.push(
        `### ${area}`,
        '',
        `| ${head.join(' | ')} |`,
        `| ${head.map(() => '---').join(' | ')} |`,
        ...app.modules
          .filter((module) => module.area === area)
          .map((module) => moduleRow(id, module)),
        '',
      );
    }
  }
  return lines;
}

function blocks(ask: Ask): string {
  const parts = APP_IDS.flatMap((id) => {
    const names = APPS[id].modules
      .filter((module) => module.asks?.includes(ask.id))
      .map((module) => module.name);
    return names.length ? [`${APPS[id].name}: ${names.join(', ')}`] : [];
  });
  return parts.join('; ');
}

const CRITERION_MARK = { met: '✓', 'not-met': '✗', 'not-tried': '–' } as const;

/** The `accept` checklist, each item marked from the probe's last run. */
function renderCriteria(ask: Ask, check: CheckReport | undefined): string[] {
  const criteria = criteriaOf(ask, check);
  if (criteria.length === 0) return [];
  // No probe: a plain checklist, ticked off by hand, not a run that skipped.
  if (!check) {
    return [
      `- **Done when** (${checklistByHand(ask.audience)}):`,
      ...criteria.map((item) => `  - [ ] ${item.text}`),
    ];
  }
  const met = criteria.filter((item) => item.result === 'met').length;
  return [
    `- **Done when** (${met} of ${criteria.length} met, ${check.date}):`,
    ...criteria.map(
      (item) =>
        `  - ${CRITERION_MARK[item.result]} ${item.text}${item.note ? ` _(${item.note})_` : ''}`,
    ),
  ];
}

function renderAsk(
  ask: Ask,
  checks: ReadonlyMap<string, CheckReport>,
): string[] {
  const apps = appsOf(ask).map((id) => APPS[id].name);
  const check = checks.get(checkId({ kind: 'ask', ask: ask.id }));
  const meta = [
    KIND_LABELS[ask.kind],
    `logged ${ask.logged}`,
    ...(ask.status === 'claimed'
      ? [`**${ASK_STATUS_INFO.claimed.label.toLowerCase()}** ${ask.claimed ?? ''}`.trim()]
      : []),
    ...(apps.length ? [`affects ${apps.join(', ')}`] : []),
    ...(ask.refs?.length ? [`see ${ask.refs.join(', ')}`] : []),
    `waiting on ${waitingOnAsk(ask)
      .map((who) => WAITING_LABELS[who])
      .join(', ')}`,
  ].join(' · ');
  const blocked = blocks(ask);
  const waitingOnThis = ASKS.filter(
    (other) => other.status !== 'fixed' && other.dependsOn?.includes(ask.id),
  );
  return [
    `### <a id="ask-${ask.id}"></a>${ask.title}`,
    '',
    meta,
    '',
    `- **Where:** ${code(ask.where)}`,
    `- **What:** ${ask.what}`,
    `- **Why:** ${ask.why}`,
    ...(ask.details ?? []).map((detail) => `  - ${detail}`),
    ...renderCriteria(ask, check),
    ...(ask.dependsOn?.length
      ? [`- **Depends on:** ${ask.dependsOn.map(askLink).join(', ')}`]
      : []),
    ...(waitingOnThis.length
      ? [
          `- **Waiting on this:** ${waitingOnThis.map((other) => askLink(other.id)).join(', ')}`,
        ]
      : []),
    ...(blocked ? [`- **Blocks:** ${blocked}`] : []),
    ...(ask.history?.length
      ? [
          '- **History:**',
          ...ask.history.map((event) => `  - ${event.date}: ${event.text}`),
        ]
      : []),
    ...(check
      ? [
          `- **Check:** ${check.intent} Last run ${check.date}: ${check.outcome}${check.verdict ? ` (${VERDICT_INFO[check.verdict].label.toLowerCase()})` : ''}.`,
        ]
      : EVIDENCE.length > 0 && ask.audience === 'backend'
        ? ['- **Check:** none yet.']
        : []),
    '',
  ];
}

function renderAsks(
  audience: Ask['audience'],
  checks: ReadonlyMap<string, CheckReport>,
): string[] {
  const unfixed = ASKS.filter(
    (ask) => ask.status !== 'fixed' && ask.audience === audience,
  );
  if (unfixed.length === 0) return ['None open.', ''];
  const lines: string[] = [];
  for (const priority of ASK_PRIORITIES) {
    const group = unfixed.filter((ask) => ask.priority === priority);
    if (group.length) {
      lines.push(
        `**${PRIORITY_LABELS[priority]}**`,
        '',
        ...group.flatMap((ask) => renderAsk(ask, checks)),
      );
    }
  }
  return lines;
}

function renderKey(): string[] {
  const smoke = EVIDENCE.length > 0;
  const lines = [
    '## Key',
    '',
    'What each label means, who acts on it and what they do next.',
    '',
  ];
  for (const group of KEY_GROUPS) {
    if (group.smoke && !smoke) continue;
    lines.push(
      `**${group.title}**`,
      '',
      '| Label | Meaning | Who acts | Next step |',
      '| --- | --- | --- | --- |',
      ...group.entries.map(
        (entry) =>
          `| ${entry.label} | ${cell(entry.meaning)} | ${cell(entry.owner)} | ${cell(entry.next)} |`,
      ),
      '',
    );
  }
  return lines;
}

function renderDisagreements(checks: ReadonlyArray<CheckReport>): string[] {
  const actionable = checks.filter((check) => isActionable(check.verdict));
  const waiting = checks.filter((check) => isWaitingForFix(check.verdict));
  if (EVIDENCE.length === 0) return [];
  return [
    '## Needs action now',
    '',
    ...(actionable.length
      ? actionable.map((check) => {
          const info = check.verdict ? VERDICT_INFO[check.verdict] : null;
          return `- **${info?.label ?? 'Check'}**: ${check.title} (${check.date}). ${info ? `${info.next}.` : ''}`;
        })
      : ['Nothing. No test shows a break or a status to update.']),
    ...(waiting.length
      ? [
          '',
          `${waiting.length} ${waiting.length === 1 ? 'fix the backend has made is' : 'fixes the backend has made are'} not on the test backend yet; each is marked **${VERDICT_INFO['claim-not-met'].label}** on its ask. Nothing to do here until they are deployed.`,
        ]
      : []),
    '',
  ];
}

export function renderDoc(): string {
  validate();
  const checkList = allChecks();
  const checks = new Map(checkList.map((check) => [check.id, check]));
  const smoke = EVIDENCE.length > 0;
  const fixed = ASKS.filter((ask) => ask.status === 'fixed');

  function verifiedCount(id: AppId): string {
    const wired = APPS[id].modules.filter(
      (module) => module.status === 'connected' || module.status === 'partial',
    );
    const done = wired.filter((module) =>
      checks.has(checkId({ kind: 'module', app: id, module: module.id })),
    );
    return `${done.length} of ${wired.length}`;
  }

  return [
    '# API integration status',
    '',
    '<!-- Generated by `pnpm status:doc` from packages/integration-status. Edit the data there; `pnpm lint` fails while this file is out of date. -->',
    '',
    `What each app gets from the test backend, and every ask with where, what and why. Updated ${UPDATED}. The same data is the \`/integration-status\` page in each app (set \`INTEGRATION_STATUS_PAGE=on\`).`,
    '',
    '## Summary',
    '',
    `| App | ${MODULE_STATUSES.map((status) => STATUS_LABELS[status]).join(' | ')} |${smoke ? ' Wired modules tested |' : ''}`,
    `| --- | ${MODULE_STATUSES.map(() => '---').join(' | ')} |${smoke ? ' --- |' : ''}`,
    ...APP_IDS.map((id) => {
      const counts = countStatuses(APPS[id]);
      return `| [${APPS[id].name}](#${APPS[id].name.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-').replaceAll(/^-|-$/g, '')}) | ${MODULE_STATUSES.map((status) => counts[status]).join(' | ')} |${smoke ? ` ${verifiedCount(id)} |` : ''}`;
    }),
    '',
    ...renderDisagreements(checkList),
    ...renderApps(checks),
    '## Backend asks',
    '',
    ...renderAsks('backend', checks),
    '## Product questions',
    '',
    ...renderAsks('product', checks),
    '## Fixed',
    '',
    ...(fixed.length
      ? fixed.map(
          (ask) =>
            `- **${ask.title}** (fixed ${ask.fixed ?? '?'}): ${ask.answer ?? ask.why}`,
        )
      : ['Nothing fixed yet.']),
    '',
    ...renderKey(),
  ].join('\n');
}
