'use client';

import * as React from 'react';

import { SearchIcon } from 'lucide-react';
import { cn } from '__SCOPE__/ui/lib/utils';
import { Input } from '__SCOPE__/ui/components/input';
import { Button } from '__SCOPE__/ui/components/button';
import { IntegrationStatusAskCard } from '__SCOPE__/ui/components/integration-status-ask-card';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '__SCOPE__/ui/components/tabs';
import { IntegrationStatusModuleList } from '__SCOPE__/ui/components/integration-status-module-list';
import {
  PRIORITY_LABELS,
  STATUS_DESCRIPTIONS,
  STATUS_LABELS,
} from '__SCOPE__/integration-status/labels';
import {
  ASK_PRIORITIES,
  type AppReport,
  type AskPriority,
  MODULE_STATUSES,
  type Module,
  type ModuleStatus,
  type ReportAsk,
} from '__SCOPE__/integration-status/types';

type Tab = 'modules' | 'asks' | 'fixed';

/** The bar and tile colour per status: the same tokens the badges use. */
const STATUS_FILL: Record<ModuleStatus, string> = {
  connected: 'bg-success',
  ready: 'bg-primary',
  blocked: 'bg-warning',
  'no-backend': 'bg-muted-foreground/40',
};

const TABS: ReadonlyArray<Tab> = ['modules', 'asks', 'fixed'];

/** A filter chip; exposes its state with aria-pressed. */
const CHIP =
  'inline-flex h-8 shrink-0 items-center justify-center rounded-full border border-border bg-background px-3.5 text-xs leading-none font-semibold whitespace-nowrap text-muted-foreground transition-colors outline-none hover:border-ring hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground';

const EMPTY =
  'rounded-xl border border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground';

function isTab(value: string): value is Tab {
  return TABS.some((tab) => tab === value);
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

function moduleMatches(module: Module, query: string): boolean {
  return includes(query, [
    module.name,
    module.area,
    module.note,
    ...module.routes,
    ...module.endpoints,
  ]);
}

function askMatches(ask: ReportAsk, query: string): boolean {
  return includes(query, [
    ask.title,
    ask.what,
    ask.why,
    ...ask.where,
    ...(ask.details ?? []),
  ]);
}

/**
 * The integration status page every app mounts at /integration-status: this
 * app's modules, the asks blocking them (where, what, why) and fixed asks.
 * `#ask-<id>` and `#module-<id>` open the right tab and item, so a link can
 * be shared in a meeting.
 */
function IntegrationStatusPage({ report }: { report: AppReport }) {
  const { app, counts, asks, fixed } = report;
  const [tab, setTab] = React.useState<Tab>('modules');
  const [query, setQuery] = React.useState('');
  const [status, setStatus] = React.useState<ModuleStatus | null>(null);
  const [priority, setPriority] = React.useState<AskPriority | null>(null);
  const [openModules, setOpenModules] = React.useState<string[]>([]);
  const askById = React.useMemo(
    () => new Map(asks.map((ask) => [ask.id, ask])),
    [asks],
  );

  // Follow #ask-… and #module-… links, including ones opened from this page.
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
        setOpenModules((current) =>
          current.includes(id) ? current : [...current, id],
        );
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

  const modules = app.modules.filter(
    (module) =>
      (status === null || module.status === status) &&
      moduleMatches(module, query),
  );
  const openAsks = asks.filter(
    (ask) =>
      (priority === null || ask.priority === priority) &&
      askMatches(ask, query),
  );
  const fixedAsks = fixed.filter((ask) => askMatches(ask, query));
  const total = app.modules.length;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <p className="text-xs font-bold tracking-[0.12em] text-primary uppercase">
          Integration status
        </p>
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
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MODULE_STATUSES.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={status === key}
              onClick={() => {
                setStatus(status === key ? null : key);
                setTab('modules');
              }}
              className="flex flex-col gap-1 rounded-xl border border-border bg-card p-3 text-left transition-colors outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:border-primary"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                <span
                  aria-hidden="true"
                  className={cn('size-2 rounded-full', STATUS_FILL[key])}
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
      </section>

      <Tabs
        value={tab}
        onValueChange={(value) => {
          if (isTab(value)) setTab(value);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList>
            <TabsTrigger value="modules">
              Modules ({app.modules.length})
            </TabsTrigger>
            <TabsTrigger value="asks">Open asks ({asks.length})</TabsTrigger>
            <TabsTrigger value="fixed">Fixed ({fixed.length})</TabsTrigger>
          </TabsList>
          <div className="relative sm:w-80">
            <SearchIcon
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              aria-label="Search modules and asks"
              placeholder="Search a screen, endpoint or ask"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        <TabsContent value="modules" className="flex flex-col gap-4">
          {status ? (
            <p className="text-sm text-muted-foreground">
              Showing {STATUS_LABELS[status].toLowerCase()} modules.{' '}
              <Button
                type="button"
                variant="link"
                onClick={() => setStatus(null)}
                className="h-auto p-0 font-semibold"
              >
                Show all
              </Button>
            </p>
          ) : null}
          {modules.length ? (
            <IntegrationStatusModuleList
              modules={modules}
              asks={askById}
              open={openModules}
              onOpenChange={setOpenModules}
              onOpenAsk={(id) => go(`ask-${id}`)}
            />
          ) : (
            <p role="status" className={EMPTY}>
              No modules match. Clear the search or the status filter.
            </p>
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
              />
            ))
          ) : (
            <p role="status" className={EMPTY}>
              Nothing fixed yet.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}

export { IntegrationStatusPage };
