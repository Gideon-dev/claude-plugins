# dev-plugins

A Claude Code plugin marketplace. One plugin so far: **integration-status**.

**Contents:** [Install](#install) · [What it does](#integration-status) · [Scripts](#scripts) · [The page](#the-page) · [Smoke layer](#the-smoke-layer-optional) · [Hooks](#hooks) · [Upgrade from v1](#upgrade-from-v1) · [Repo layout](#repo-layout) · [Contributing](#contributing)

## Install

**From a terminal** (works everywhere, including when the VS Code chat says `/plugin isn't available in this environment`):

```
claude plugin marketplace add git@github.com:Gideon-dev/claude-plugins.git
claude plugin install integration-status@dev-plugins
```

**Or inside a Claude Code session** that supports the plugin menu (terminal `claude`, desktop app):

```
/plugin marketplace add git@github.com:Gideon-dev/claude-plugins.git
/plugin install integration-status@dev-plugins
```

Then start a new session (in VS Code: Ctrl+Shift+P → "Developer: Reload Window").

| Need to know | |
|---|---|
| Private repo | You need collaborator access and an SSH key git can use. Over HTTPS: `https://github.com/Gideon-dev/claude-plugins.git` |
| Hooks | Need Node on your PATH |
| Scripts in your repo | Need Node 22.18+ (they run TypeScript directly) |
| Updates | `claude plugin marketplace update dev-plugins` |

## integration-status

For JS/TS monorepos (pnpm, Turborepo, Next.js apps) built against a backend that is still being built.

| It gives you | How |
|---|---|
| One answer to "what is connected?" | Every screen is a **module** with a status, in one typed package |
| Backend asks nobody loses | Every **ask** records where, what and why, and moves open → claimed → fixed |
| A doc that cannot go stale | `docs/api-integration-status.md` is generated; lint fails when it is out of date |
| A page both teams read | `/integration-status` in each app, behind a flag |
| Statuses that cannot lag | Lint fails when a status has fallen behind its own reasons |
| Proof, not someone's word (v2, optional) | Playwright checks test each claim and show what they found beside it |

**Use it:** in a new monorepo say "set up integration status". After that just wire screens; the skill loads on API work and the hooks catch what was missed.

### Statuses

| Module | Means | Who acts |
|---|---|---|
| Connected | Wired, and it works against the test backend | Nobody |
| Partly connected | Wired, part of it held back | Shown per module: Frontend, Backend, Product, Check |
| Ready to wire | Endpoints exist, screen not wired | Frontend |
| Blocked | An ask stops the work | Backend or Product |
| No backend | No endpoint yet | Backend |

| Ask | Means | Who acts |
|---|---|---|
| Open | Logged, not answered | Backend or Product |
| Claimed | Said to be fixed, not checked | Frontend, or the ask's probe |
| Fixed | Checked on the test backend | Nobody |

## Scripts

These run in **your monorepo** after the scaffold, from the repo root.

| Command | What it does | Writes |
|---|---|---|
| `pnpm status:doc` | Generates the markdown doc from the data. Fails, naming the entry, if the data has a problem | `docs/api-integration-status.md` |
| `pnpm status:doc --check` | Fails if the doc is stale or the data has a problem. Run by `pnpm lint` | Nothing |
| `pnpm status:doc --problems` | Lists every data problem without failing. For upgrades | Nothing |
| `pnpm lint` | Your lint, then `status:doc --check`. Also warns (never fails) about checks that call for a change | Nothing |

With the smoke layer:

| Command | What it does | Writes |
|---|---|---|
| `pnpm status:smoke` | Runs every check against the test backend. Safe to run any time | `smoke/.last-run.json` (gitignored) |
| `pnpm status:smoke --record` | Same, and records the evidence | `src/data/evidence.ts` (tracked) |
| `pnpm status:smoke <file>` | Runs one check. Also `--project probes`, `-g <text>` | Only that check's entry |
| `pnpm status:smoke --ui` | Playwright's UI mode, for debugging. Also `--headed` | As above |
| `pnpm status:smoke --if-stale 20h` | Skips if a run happened in the last 20 hours | As above |
| `pnpm status:schedule` | **Opt-in.** Registers a nightly run on this machine (Windows only for now). `--at 02:00` sets the time | A scheduled task; no files |
| `pnpm status:schedule --status` | Says whether the nightly run is registered | Nothing |
| `pnpm status:schedule --remove` | Deletes the nightly run | Nothing |

A red `status:smoke` run means a check contradicts the data. It never fails lint and never blocks a merge.

## The page

`/integration-status` in each app; a 404 unless `INTEGRATION_STATUS_PAGE=on`; never indexed.

- **Modules** as a list or a grid, with a tab per status and a "waiting on" filter (what is mine?).
- **Open asks** and **Fixed** asks, with a Copy ask button for tickets.
- **How to read this page**: every label, what it means, who acts, what they do next. The same text is the tooltip on each badge.
- **Shareable links**: `#module-<id>`, `#ask-<id>`, `#check-<id>`, and `?view=grid&status=blocked&waiting=backend`.
- With the smoke layer: a **Checks** tab, a verification badge on each module and ask, and for each check its intent, steps, requests, result, and what a pass does not prove.

## The smoke layer (optional)

Playwright checks that test what the data claims. Added only when you ask; the core package never imports Playwright.

| Check | Written when | Tests |
|---|---|---|
| **Probe** (`smoke/asks/<ask-id>.probe.ts`) | An ask is logged | The backend endpoint, by HTTP. No browser |
| **Smoke** (`smoke/modules/<app>/<module-id>.smoke.ts`) | A screen is wired | The real screen in a browser, against the test backend |

The entry's status sets what is expected:

| Status | Expected | A surprise means |
|---|---|---|
| Ask open | Probe fails | It passes: fixed without notice |
| Ask claimed | Run to find out | Pass: mark it fixed. Fail: claim not met |
| Ask fixed | Probe passes | It fails: regression |
| Module connected | Smoke passes | It fails: regression |
| Module partly connected | Run to find out | It passes: ready to promote |

**The loop:** `pnpm status:smoke` → read the result → change the statuses it calls for → `pnpm status:smoke --record` → `pnpm status:doc` → commit. The suite never edits a status; a person or Claude does.

**Safety:** only the method, path and status of each request are recorded. No headers, tokens or bodies. Credentials live in `smoke/.env`, which is gitignored.

**Nightly run:** opt-in per machine with `pnpm status:schedule`. It writes only gitignored files; you see what it found on the local page, in `pnpm status:doc`, as a lint warning, and at the start of a Claude session.

Full guide: [`references/smoke.md`](plugins/integration-status/skills/integration-status/references/smoke.md).

## Hooks

Ship with the plugin; Node, no dependencies.

| Hook | Does |
|---|---|
| **Stop** | Sends Claude back once if this session committed API wiring with no later `docs(integration-status)` log commit. With the smoke layer: also if no check was added, or a run's result is not in the data yet |
| **SessionStart** | Remembers where the session started. With the smoke layer: tells Claude what the checks found |

**Check your repo layout.** The defaults expect:

- `apps/*/src/hooks/use-*.ts` (data hooks)
- `apps/*/src/app/api/` (BFF routes)
- `@repo/api-client` (the SDK package apps import)

If yours differs, add `.claude/integration-status.json` at the repo root, as [`references/hook-config.md`](plugins/integration-status/skills/integration-status/references/hook-config.md) explains. Without it the hook will not recognise your wiring commits.

## Upgrade from v1

Updating the plugin changes nothing in a repo that is already set up: the code lives in your repo. Plugin v2 keeps working with a v1 repo, and a v2 repo keeps working for a teammate without the plugin.

To upgrade, ask Claude: "upgrade integration status to v2". It runs in four stages, one commit each, each revertible:

| Stage | Adds | New dependency |
|---|---|---|
| 1. Core | Partly connected, claimed, pending items, waiting-on, lag rules, label key | None |
| 2. Page | Grid view, status tabs, filters, key panel | None |
| 3. Smoke (opt-in) | Probes, smokes, evidence, Checks tab | `@playwright/test` |
| 4. Schedule (opt-in, per machine) | Nightly run | None |

Stage 1 lists every status that has fallen behind before enforcing the rules, so you correct them in that commit. Guide: [`references/upgrade-v2.md`](plugins/integration-status/skills/integration-status/references/upgrade-v2.md).

## Repo layout

```
plugins/integration-status/
  .claude-plugin/plugin.json     name, version
  hooks/                         SessionStart + Stop hooks
  skills/integration-status/
    SKILL.md                     when and how to log, verify, upgrade
    references/
      scaffold.md                set up a new repo
      data-model.md              field rules and examples
      smoke.md                   writing and running checks
      upgrade-v2.md              v1 → v2, stage by stage
      hook-config.md             per-repo hook settings
    templates/
      package/                   the typed package (types, labels, report, doc)
      ui/                        the page's components
      app-route/                 the /integration-status route
      smoke/                     the Playwright layer
```

### The personal skill

A copy of the skill can live at `~/.claude/skills/integration-status/` (no hooks). When the plugin is installed too, both show up; the plugin's is `integration-status:integration-status`. After editing the skill here, copy it over again:

```
cp -r plugins/integration-status/skills/integration-status ~/.claude/skills/
```

## Contributing

The installed plugin is a copy in `~/.claude/plugins/cache/`, not your clone, so editing a clone changes nothing until you point Claude Code at it or push and update.

**Try changes locally.** Install from your clone instead of GitHub:

```
git clone git@github.com:Gideon-dev/claude-plugins.git
claude plugin marketplace remove dev-plugins
claude plugin marketplace add ./claude-plugins
claude plugin install integration-status@dev-plugins
```

After each edit run `claude plugin marketplace update dev-plugins` and reload VS Code (or start a new session). Switch back to the GitHub marketplace the same way when you are done.

**Share a change.**

1. Work on a branch and open a pull request; `main` is what everyone installs from.
2. Bump `version` in both `plugins/integration-status/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` (patch for fixes, minor for new behaviour, major for breaking changes to the data model or hook config).
3. Use Conventional Commits: `feat(integration-status): …`, `fix(integration-status): …`, `docs: …`.
4. Test against a throwaway monorepo before merging: scaffold it, run `pnpm status:doc --check`, the type check, the page, and the hooks (see `references/hook-config.md`, "How it decides"). A wrong check in the Stop hook blocks everyone's sessions.
5. After the merge, everyone runs `claude plugin marketplace update dev-plugins`.

If you also keep the personal skill copy in `~/.claude/skills/integration-status/`, re-copy it after pulling, or delete it and use the plugin only.
