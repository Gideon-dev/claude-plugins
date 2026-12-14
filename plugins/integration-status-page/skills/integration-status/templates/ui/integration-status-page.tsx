'use client';

import * as React from 'react';

import { SearchIcon } from 'lucide-react';
import { cn } from '__SCOPE__/ui/lib/utils';
import { Input } from '__SCOPE__/ui/components/input';
import { IntegrationStatusAskCard } from '__SCOPE__/ui/components/integration-status-ask-card';
import { IntegrationStatusCheckList } from '__SCOPE__/ui/components/integration-status-check-list';
import { IntegrationStatusCoverage } from '__SCOPE__/ui/components/integration-status-coverage';
import { IntegrationStatusKey } from '__SCOPE__/ui/components/integration-status-key';
import { IntegrationStatusLogs } from '__SCOPE__/ui/components/integration-status-logs';
import { IntegrationStatusModuleGrid } from '__SCOPE__/ui/components/integration-status-module-grid';
import { IntegrationStatusModuleList } from '__SCOPE__/ui/components/integration-status-module-list';
import { IntegrationStatusText } from '__SCOPE__/ui/components/integration-status-text';
import {
  IntegrationStatusViewSwitch,
  type ModuleView,
  type StatusFilter,
} from '__SCOPE__/ui/components/integration-status-view-switch';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '__SCOPE__/ui/components/tabs';
import {
  isActionable,
  isDisagreement,
} from '__SCOPE__/integration-status/evidence';
import {
  PRIORITY_LABELS,
  STATUS_DESCRIPTIONS,
  STATUS_LABELS,
  VERDICT_INFO,
} from '__SCOPE__/integration-status/labels';
import {
  ASK_PRIORITIES,
  type AppReport,
  type AskPriority,
  MODULE_STATUSES,
  type ModuleStatus,
  type ReportAsk,
  type ReportModule,
  WAITING_ON,
  type WaitingOn,
} from '__SCOPE__/integration-status/types';

type Tab = 'modules' | 'asks' | 'fixed' | 'checks';

/** The bar and tile colour per status: the same tokens the badges use. */
const STATUS_FILL: Record<ModuleStatus, string> = {
  connected: 'bg-success',
  partial: 'bg-success/50',
  ready: 'bg-primary',
  blocked: 'bg-warning',
  'no-backend': 'bg-muted-foreground/40',
};

const TABS: ReadonlyArray<Tab> = ['modules', 'asks', 'fixed', 'checks'];
const VIEW_KEY = 'integration-status:view';

/** A filter chip; exposes its state with aria-pressed. */
const CHIP =
  'inline-flex h-8 shrink-0 items-center justify-center rounded-full border border-border bg-background px-3.5 text-xs leading-none font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:border-ring hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground';

const EMPTY =
  'rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground';

const TILE =
  'flex flex-col gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary';

function isTab(value: string): value is Tab {
  return TABS.some((tab) => tab === value);
}

function isStatus(value: string | null): value is ModuleStatus {
  return MODULE_STATUSES.some((status) => status === value);
}

function isWaiting(value: string | null): value is WaitingOn {
  return WAITING_ON.some((who) => who === value);
}

/** A bar segment's flex-grow: its module count. */
function shareStyle(count: number): React.CSSProperties {
  return { flexGrow: count };
}

function includes(query: string, fields: ReadonlyArray<string>): boolean {
  const term = query.trim().toLowerCase();
  return (
    term === '' || fields.some((field) => field.toLowerCase().includes(term))
  );
}

function moduleMatches(module: ReportModule, query: string): boolean {
  return includes(query, [
    module.name,
    module.area,
    module.note,
    ...module.routes,
    ...module.endpoints,
    ...(module.pending ?? []).map((item) => item.what),
  ]);
}

function askMatches(ask: ReportAsk, query: string): boolean {
  return includes(query, [
    ask.title,
    ask.what,
    ask.why,
    ...ask.where,
    ...(ask.details ?? []),
    ...(ask.accept ?? []),
    ...(ask.history ?? []).map((event) => event.text),
  ]);
}

interface IntegrationStatusPageProps {
  report: AppReport;
  /** YYYY-MM-DD from the server, to say how old a check's evidence is. */
  today: string;
}

/**
 * The integration status page every app mounts at /integration-status: this
 * app's modules, the asks holding them up (where, what, why), fixed asks
 * and, once the smoke layer has recorded anything, the checks behind them.
 *
 * `#ask-<id>`, `#module-<id>` and `#check-<id>` open the right tab and item,
 * and `?view=grid&status=blocked&waiting=backend` restores the Modules
 * view, so a link shows the reader what the sender saw.
 */
function IntegrationStatusPage({ report, today }: IntegrationStatusPageProps) {
  const { app, counts, asks, fixed, modules, checks, smoke } = report;
  const [tab, setTab] = React.useState<Tab>('modules');
  const [query, setQuery] = React.useState('');
  const [view, setView] = React.useState<ModuleView>('list');
  const [status, setStatus] = React.useState<StatusFilter>(null);
  const [waiting, setWaiting] = React.useState<WaitingOn | null>(null);
  const [priority, setPriority] = React.useState<AskPriority | null>(null);
  const [openModules, setOpenModules] = React.useState<string[]>([]);
  const [restored, setRestored] = React.useState(false);
  const askById = React.useMemo(
    () => new Map(asks.map((ask) => [ask.id, ask])),
    [asks],
  );

  // Restore the Modules view from the link, then from the last visit.
  React.useEffect(() => {
    function restore(): void {
      const params = new URLSearchParams(window.location.search);
      const fromLink = params.get('view');
      let stored: string | null = null;
      try {
        stored = window.localStorage.getItem(VIEW_KEY);
      } catch {
        // Storage blocked: the list is the default.
      }
      const next = fromLink ?? stored;
      if (next === 'grid' || next === 'list') setView(next);
      const wanted = params.get('status');
      if (isStatus(wanted) || wanted === 'disagrees') setStatus(wanted);
      const who = params.get('waiting');
      if (isWaiting(who)) setWaiting(who);
      setRestored(true);
    }
    restore();
  }, []);

  // Keep the link in step with the view, without adding history entries.
  React.useEffect(() => {
    if (!restored) return;
    const url = new URL(window.location.href);
    const set = (key: string, value: string | null) => {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    };
    set('view', view === 'grid' ? 'grid' : null);
    set('status', status);
    set('waiting', waiting);
    window.history.replaceState(window.history.state, '', url);
    try {
      window.localStorage.setItem(VIEW_KEY, view);
    } catch {
      // Storage blocked: the link still carries the view.
    }
  }, [restored, view, status, waiting]);

  // Follow #ask-…, #module-… and #check-… links, including ones opened from
  // this page.
  React.useEffect(() => {
    function follow(): void {
      const hash = decodeURIComponent(window.location.hash.slice(1));
      if (hash.startsWith('ask-')) {
        const id = hash.slice(4);
        setTab(fixed.some((ask) => ask.id === id) ? 'fixed' : 'asks');
        setPriority(null);
      } else if (hash.startsWith('module-')) {
        const id = hash.slice(7);
        setTab('modules');
        setStatus(null);
        setWaiting(null);
        setOpenModules((current) =>
          current.includes(id) ? current : [...current, id],
        );
      } else if (hash.startsWith('check-')) {
        setTab('checks');
      } else {
        return;
      }
      setQuery('');
      // After the tab renders, bring the item into view.
      window.requestAnimationFrame(() =>
        document.getElementById(hash)?.scrollIntoView({ block: 'start' }),
      );
    }
    follow();
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [fixed]);

  function go(hash: string): void {
    if (window.location.hash === `#${hash}`) {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } else {
      window.location.hash = hash;
    }
  }

  const disagreeing = modules.filter((module) =>
    isDisagreement(module.check?.verdict ?? null),
  );
  const shownModules = modules.filter(
    (module) =>
      (status === null ||
        (status === 'disagrees'
          ? disagreeing.includes(module)
          : module.status === status)) &&
      (waiting === null || module.waitingOn.includes(waiting)) &&
      moduleMatches(module, query),
  );
  const waitingFor = (who: WaitingOn): number =>
    modules.filter((module) => module.waitingOn.includes(who)).length;
  const waitingCounts: Record<WaitingOn, number> = {
    frontend: waitingFor('frontend'),
    backend: waitingFor('backend'),
    product: waitingFor('product'),
    check: waitingFor('check'),
  };
  const openAsks = asks.filter(
    (ask) =>
      (priority === null || ask.priority === priority) &&
      askMatches(ask, query),
  );
  const fixedAsks = fixed.filter((ask) => askMatches(ask, query));
  const total = modules.length;
  const actionable = checks.filter((check) => isActionable(check.verdict));
  // What the last unrecorded run found that the record does not show yet.
  const unrecorded = report.sinceRecord;
  const unrecordedBroke = unrecorded.filter((change) =>
    isDisagreement(change.verdict),
  ).length;
  const filtered = status !== null || waiting !== null;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-bold tracking-[0.12em] text-primary uppercase">
            Integration status
          </p>
          <div className="flex items-center gap-2">
            {smoke ? (
              <IntegrationStatusLogs changes={unrecorded} onOpen={go} />
            ) : null}
            <IntegrationStatusKey smoke={smoke} />
          </div>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
          {app.name}
        </h1>
        <p className="max-w-[68ch] text-base leading-relaxed text-muted-foreground">
          {app.summary}
        </p>
        <p className="font-mono text-xs text-muted-foreground">
          Updated {report.updated} · test backend · dev port {app.port}
        </p>
      </header>

      {report.problems.length ? (
        <section
          aria-labelledby="problems-heading"
          className="flex flex-col gap-2 rounded-xl border border-destructive/50 bg-destructive/5 p-4"
        >
          <h2 id="problems-heading" className="text-sm font-bold">
            The data has {report.problems.length}{' '}
            {report.problems.length === 1 ? 'problem' : 'problems'}
          </h2>
          <p className="text-sm text-muted-foreground">
            A status has fallen behind what the data itself says. Lint fails
            until these are fixed in <code>packages/integration-status</code>.
          </p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {report.problems.map((problem) => (
              <li key={problem} className="leading-snug">
                <IntegrationStatusText text={problem} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {actionable.length ? (
        <section
          aria-labelledby="look-heading"
          className={cn(
            'flex flex-col gap-2 rounded-xl border p-4',
            actionable.some((check) => isDisagreement(check.verdict))
              ? 'border-destructive/50 bg-destructive/5'
              : 'border-border bg-card',
          )}
        >
          <h2 id="look-heading" className="text-sm font-bold">
            Needs action now: {actionable.length}
          </h2>
          <ul className="flex flex-col gap-1.5 text-sm">
            {actionable.map((check) => {
              const info = check.verdict ? VERDICT_INFO[check.verdict] : null;
              return (
                <li key={check.id} className="leading-snug">
                  <span
                    className={cn(
                      'font-semibold',
                      isDisagreement(check.verdict) && 'text-destructive',
                    )}
                  >
                    {info?.label}:
                  </span>{' '}
                  <a
                    href={`#check-${check.id}`}
                    className="font-semibold hover:underline"
                  >
                    {check.title}
                  </a>
                  <span className="text-muted-foreground">
                    {' '}
                    · {check.date} · {info?.next}.
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section
        aria-labelledby="summary-heading"
        className="flex flex-col gap-3"
      >
        <h2 id="summary-heading" className="sr-only">
          Summary
        </h2>
        <div
          role="img"
          aria-label={MODULE_STATUSES.map(
            (key) => `${counts[key]} ${STATUS_LABELS[key]}`,
          ).join(', ')}
          className="flex h-2.5 overflow-hidden rounded-full bg-muted"
        >
          {MODULE_STATUSES.map((key) =>
            counts[key] ? (
              <span
                key={key}
                className={cn('h-full', STATUS_FILL[key])}
                style={shareStyle(counts[key])}
              />
            ) : null,
          )}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {MODULE_STATUSES.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              onClick={() => {
                setStatus(status === key ? null : key);
                setTab('modules');
              }}
              className={TILE}
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn('size-2 shrink-0 rounded-full', STATUS_FILL[key])}
                />
                {STATUS_LABELS[key]}
              </span>
              <span className="text-2xl font-extrabold tabular-nums">
                {counts[key]}
                <span className="text-sm font-semibold text-muted-foreground">
                  {' '}
                  / {total}
                </span>
              </span>
              <span className="text-[11px] leading-snug text-muted-foreground">
                {STATUS_DESCRIPTIONS[key]}
              </span>
            </button>
          ))}
        </div>
        {smoke ? (
          <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <IntegrationStatusCoverage
              coverage={report.coverage}
              onOpen={() => setTab('checks')}
            />
            <button
              type="button"
              onClick={() => setTab('checks')}
              className={TILE}
            >
              <span className="text-xs font-semibold text-muted-foreground">
                Needs action now
              </span>
              <span
                className={cn(
                  'text-2xl font-extrabold tabular-nums',
                  actionable.some((check) => isDisagreement(check.verdict)) &&
                    'text-destructive',
                )}
              >
                {actionable.length}
              </span>
              <span className="text-[11px] leading-snug text-muted-foreground">
                {actionable.length
                  ? 'In the recorded results, something broke, or a test shows a status to update.'
                  : 'Nothing in the recorded results: nothing has broken, and every status is up to date.'}
              </span>
              {unrecorded.length ? (
                <span
                  className={cn(
                    'mt-auto rounded-lg px-2 py-1.5 text-[11px] leading-snug',
                    unrecordedBroke
                      ? 'bg-destructive/10 text-destructive'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  The last run on this machine found {unrecorded.length}{' '}
                  {unrecorded.length === 1 ? 'change' : 'changes'} not recorded
                  yet
                  {unrecordedBroke
                    ? `, ${unrecordedBroke} broke or changed`
                    : ''}
                  . See the logs icon at the top.
                </span>
              ) : null}
            </button>
          </div>
        ) : null}
      </section>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (isTab(value)) setTab(value);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="modules">Modules ({total})</TabsTrigger>
            <TabsTrigger value="asks">Open asks ({asks.length})</TabsTrigger>
            <TabsTrigger value="fixed">Fixed ({fixed.length})</TabsTrigger>
            {smoke ? (
              <TabsTrigger value="checks">Checks ({checks.length})</TabsTrigger>
            ) : null}
          </TabsList>
          <div className="relative sm:w-72">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Search modules, asks and checks"
              placeholder="Search a screen, endpoint or ask"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <TabsContent value="modules" className="flex flex-col gap-4">
          <IntegrationStatusViewSwitch
            view={view}
            onViewChange={setView}
            status={status}
            onStatusChange={setStatus}
            waiting={waiting}
            onWaitingChange={setWaiting}
            counts={counts}
            total={total}
            disagrees={disagreeing.length}
            waitingCounts={waitingCounts}
          />
          {shownModules.length === 0 ? (
            <p role="status" className={EMPTY}>
              No modules match.{' '}
              {filtered || query
                ? 'Clear the search or the filters.'
                : null}
            </p>
          ) : view === 'grid' ? (
            <IntegrationStatusModuleGrid
              modules={shownModules}
              asks={askById}
              open={openModules}
              onOpenChange={setOpenModules}
              onOpenAsk={(id) => go(`ask-${id}`)}
              smoke={smoke}
              today={today}
            />
          ) : (
            <IntegrationStatusModuleList
              modules={shownModules}
              asks={askById}
              open={openModules}
              onOpenChange={setOpenModules}
              onOpenAsk={(id) => go(`ask-${id}`)}
              smoke={smoke}
              today={today}
            />
          )}
        </TabsContent>

        <TabsContent value="asks" className="flex flex-col gap-4">
          <div
            role="group"
            aria-label="Filter by priority"
            className="flex flex-wrap gap-2"
          >
            <button
              type="button"
              aria-pressed={priority === null}
              onClick={() => setPriority(null)}
              className={CHIP}
            >
              All
            </button>
            {ASK_PRIORITIES.map((key) => {
              const count = asks.filter((ask) => ask.priority === key).length;
              return count ? (
                <button
                  key={key}
                  type="button"
                  aria-pressed={priority === key}
                  onClick={() => setPriority(priority === key ? null : key)}
                  className={CHIP}
                >
                  {PRIORITY_LABELS[key]} ({count})
                </button>
              ) : null;
            })}
          </div>
          {openAsks.length ? (
            openAsks.map((ask) => (
              <IntegrationStatusAskCard
                key={ask.id}
                ask={ask}
                onOpenModule={(id) => go(`module-${id}`)}
                smoke={smoke}
                today={today}
              />
            ))
          ) : (
            <p role="status" className={EMPTY}>
              No open asks match.
            </p>
          )}
        </TabsContent>

        <TabsContent value="fixed" className="flex flex-col gap-4">
          {fixedAsks.length ? (
            fixedAsks.map((ask) => (
              <IntegrationStatusAskCard
                key={ask.id}
                ask={ask}
                onOpenModule={(id) => go(`module-${id}`)}
                smoke={smoke}
                today={today}
              />
            ))
          ) : (
            <p role="status" className={EMPTY}>
              Nothing fixed yet.
            </p>
          )}
        </TabsContent>

        {smoke ? (
          <TabsContent value="checks" className="flex flex-col gap-4">
            <IntegrationStatusCheckList
              checks={checks}
              unchecked={report.unchecked}
              query={query}
              today={today}
              onOpen={go}
            />
          </TabsContent>
        ) : null}
      </Tabs>
    </main>
  );
}

export { IntegrationStatusPage };
