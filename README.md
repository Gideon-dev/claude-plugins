# dev-plugins

A Claude Code plugin marketplace. One plugin so far: **integration-status-page** (4.0.3).

This README is the handbook: what the plugin is for, how to work with it day to day, every command, and what each part does and does not prove. The skill's own references go deeper and are linked where they matter.

**Contents**

1. [Install and update](#install-and-update)
2. [What it is for](#what-it-is-for)
3. [Quick start](#quick-start)
4. [Concepts](#concepts): modules, asks, waiting on, lag rules
5. [Two ways to run it](#two-ways-to-run-it): core only, or with the smoke layer
6. [Commands](#commands)
7. [Workflows](#workflows): what to do when…
8. [The smoke layer](#the-smoke-layer): probes, smokes, verdicts, what a pass proves
9. [The page](#the-page): tabs, tiles, badges, links
10. [Hooks](#hooks)
11. [Upgrade a repo to the current version](#upgrade-a-repo-to-the-current-version): from any version
12. [Troubleshooting and FAQ](#troubleshooting-and-faq)
13. [Repo layout](#repo-layout) · [Contributing](#contributing)

---

## Install and update

### 1. Install the plugin (once per machine)

In a terminal (works everywhere, including VS Code, where `/plugin` isn't available):

```
claude plugin marketplace add Gideon-dev/claude-plugins
claude plugin install integration-status-page@dev-plugins
```

Or in the chat of the terminal `claude` or the desktop app: the same two lines, starting `/plugin` instead of `claude plugin`.

Then start a new session (VS Code: Ctrl+Shift+P → "Developer: Reload Window").

### 2. Use it in a repo

| The repo | Ask Claude |
|---|---|
| Doesn't have it yet | **"set up integration status"**: copies the files, fills in every screen, stamps the repo |
| Already has it (committed by a teammate) | Nothing to set up: ask **"what's the integration status?"** or just wire screens |
| Wants the Playwright checks | **"add the smoke layer"** (needs a test account in `smoke/.env`) |

### 3. Get a new release

| Step | Command or ask | Updates |
|---|---|---|
| Plugin | `claude plugin marketplace update dev-plugins`, then `claude plugin update integration-status-page@dev-plugins`, then a new session | The skill and the hooks, in every repo |
| Each repo | **"update integration status"** | The files setup copied in: unchanged ones are replaced, edited ones merged with you. Plan first, nothing written until you agree |

Skip the plugin step: turn on auto-update for `dev-plugins` under `/plugin` → Marketplaces.

The same ask works from any version a repo is on: [Upgrade a repo to the current version](#upgrade-a-repo-to-the-current-version).

### With or without the smoke layer

| | Without | With |
|---|---|---|
| An update refreshes | The package code and the page | Also the smoke runner, helpers, reporter and config |
| Never touched | `src/data/` | Also your checks, `smoke/sign-in.ts`, `smoke/.env`, your own smoke helpers |
| After an update, run | `pnpm lint`, type check | Also `pnpm status:smoke` (without `--record`) |

An update never adds the smoke layer: ask for it.

### Needs

Node on your PATH (hooks); Node 22.18+ or 23.6+ in the repo (its scripts run TypeScript directly).

---

## What it is for

For JS/TS monorepos (pnpm, Turborepo, Next.js apps) built against a backend that is still being built.

The problem it solves: nobody can say quickly which screens really work against the test backend, backend issues get lost in chats without the endpoint or the reason, and a hand-written status doc goes stale the day someone forgets to edit it.

| It gives you | How |
|---|---|
| One answer to "what is connected?" | Every screen is a **module** with a status, in one typed package |
| Backend asks nobody loses | Every **ask** records where, what and why, and moves open → claimed → fixed |
| A doc that cannot go stale | `docs/api-integration-status.md` is generated; lint fails when it is out of date |
| A page both teams read | `/integration-status` in each app, behind a flag |
| Statuses that cannot lag | Lint fails when a status has fallen behind its own reasons |
| Proof, not someone's word (optional) | Playwright checks test each claim and show what they found beside it |

**What it is not:**

- **Not automatic detection.** Nothing scans your code for wiring. The data is only as good as the logging; the skill, the lag rules and the hooks exist to keep the logging honest.
- **Not an end-to-end test suite.** The smoke layer checks *claims in the data*, one shallow check per screen or ask. It does not walk user journeys, and it is not a merge gate. Keep your real e2e suite if you have one. See [Is the smoke layer an e2e suite?](#is-the-smoke-layer-an-e2e-suite)

---

## Quick start

1. Install the plugin (above) and open a Claude Code session in your monorepo.
2. Say **"set up integration status"**. Claude scaffolds the package, wires the scripts and lint, adds `/integration-status` to each app, and fills in **every existing screen** as a module with an honest status. It asks you only what the repo cannot tell it (app display names, whether you want the page, whether you want the smoke layer).
3. From then on, just do frontend work. The skill loads whenever you wire a screen or hit a backend problem, and Claude logs it. The hooks catch a session that wired something without logging it.
4. To look: set `INTEGRATION_STATUS_PAGE=on` in an app's env and open `/integration-status`, or read `docs/api-integration-status.md`, or ask Claude "what's the integration status?".

Nothing is upgraded, scaffolded or added (including the smoke layer) unless you ask.

---

## Concepts

All data lives in `packages/integration-status/src/data/`: one file per app (its modules), `asks.ts` (every ask) and, with the smoke layer, `evidence.ts` (recorded check results). Field rules: [`references/data-model.md`](plugins/integration-status-page/skills/integration-status/references/data-model.md).

### Modules: one per screen

A module is a screen or feature **as people in a demo see it**, not one per endpoint.

| Status | Means | Who acts |
|---|---|---|
| Connected | Wired, and all of it works against the test backend | Nobody |
| Partly connected | Wired and usable, but something is held back. It must say what: a linked ask, or a `pending` item | Shown per module |
| Ready to wire | Endpoints exist; the screen is not wired yet | Frontend |
| Blocked | Endpoints exist, but an open or claimed ask stops the work | Backend or Product |
| No backend | No endpoint yet | Backend |

A `pending` item explains a partly connected module beyond its asks. Its owner is either `frontend` (code still to write: mock data to replace, a field to wire) or `check` ("should work, nobody has confirmed it": needs a browser or staging check).

### Asks: one per backend or product problem

| Field | Rule |
|---|---|
| `where` | The endpoints and screens involved |
| `what` | **The exact ask**, as something the backend can do: "Return 404, not 500, when the id does not exist." Not the symptom |
| `why` | **What it breaks for people**: "Learners see a crash page instead of 'Course not found'." |
| `kind` | `security` · `bug` · `missing` · `contract` · `environment` · `question` |
| `priority` | `urgent` · `high` · `normal` · `low` |
| `audience` | `backend`, or `product` for a decision no endpoint can fix |
| `accept` | **Done when**: a checklist of observable results that close the ask ("A ticket comes with its `reference`"). The probe ticks each item met, not met or not tried; a product ask's items are decisions, ticked by hand |
| `dependsOn` | Asks this one waits on (a deploy, another fix). Shown as "Depends on", and on the other ask as "Waiting on this" |
| `history` | Dated events, newest first: logged, re-checked, claimed, reopened, and what each showed |

How to word all of it, so engineers and non-technical staff can both act on it: [`references/writing.md`](plugins/integration-status-page/skills/integration-status/references/writing.md). Plain words, concrete facts, who acts and what's next; no word limits, no fog, never a test account's name or email.

| Ask status | Means | Who acts |
|---|---|---|
| Open | Logged, not answered | Backend or Product |
| Claimed | The backend *says* it is fixed; nobody has checked. **It still holds its modules up** | Frontend, or the ask's probe |
| Fixed | Checked on the test backend. Kept forever with its `answer`, never deleted | Nobody |

A fix is not a fix until someone has checked it. That is the whole point of `claimed`.

### Waiting on (derived, never written)

Every module and ask shows who it is waiting on: **Frontend**, **Backend**, **Product** or **Check**. It is worked out from the data (a linked open ask's audience, a claimed ask, each `pending` item's owner, the status itself). More than one is normal. The page filters by it, so each person can find what is theirs.

### Lag rules: a status cannot quietly fall behind

`pnpm status:doc` (and so `pnpm lint`) fails, naming the entry, when:

| The data says | The fix |
|---|---|
| Partly connected, but no open or claimed ask and no `pending` item | Promote to connected, or say what is pending |
| Blocked, but no open or claimed ask | Link the ask, or change the status |
| Connected, but still has `pending` items | Make it partly connected, or remove the items |
| A claimed ask whose recorded probe passed | Mark it fixed *(smoke layer only)* |
| Partly connected, held only by `check` items, with a recorded passing smoke | Clear the items and promote *(smoke layer only)* |
| A fixed ask with no `fixed` date, a claimed ask with no `claimed` date | Add the date |

It also rejects plain mistakes: duplicate ids, a module linking an unknown ask, malformed dates. Fix the data as the message says; never work around a rule.

---

## Two ways to run it

The smoke layer is opt-in. `integrationStatus.layers` in `packages/integration-status/package.json` says what a repo has installed.

| | Core + page (`layers: ["core", "page"]`) | With the smoke layer (`+ "smoke"`) |
|---|---|---|
| Statuses | All statuses: partly connected, `pending`, claimed, waiting on | Same |
| Doc and lint | Generated doc; lint fails when stale | Same, plus a **warning** (never a failure) when results need action |
| Lag rules | The data-only rules | All rules, including the two that read recorded results |
| Page | List and grid, status tabs, waiting-on filter, key panel, Copy ask | Same, plus a **Checks** tab, a verification badge on every module and ask, and two coverage tiles |
| Claude writes | Data only | Data, plus a **probe** for each new ask and a **smoke** for each wired screen |
| How `claimed` becomes `fixed` | Someone checks by hand and tells Claude | The ask's probe runs; a pass confirms the claim |
| Dependencies | None beyond TypeScript | `@playwright/test`, and Chromium for module smokes |
| Evidence | `src/data/evidence.ts` exists but stays empty | Written by `pnpm status:smoke --record` |

**Without the smoke layer**, every status is someone's word, kept honest by the lag rules and the logging habit. **With it**, the statuses that have a check are backed by a recorded result. The ones without a check are still someone's word, and the page says so ("Not tested").

The smoke layer can be added at any time without redoing anything: ask Claude to "add the smoke layer".

---

## Commands

All run in **your monorepo**, from its root, after the scaffold.

### Every change: the doc

| Command | When | What it does | Writes |
|---|---|---|---|
| `pnpm status:doc` | After any change to the data | Regenerates the doc. Fails, naming the entry, if the data has a problem or a status has fallen behind | `docs/api-integration-status.md` |
| `pnpm status:doc --check` | In lint and CI | Fails if the doc is stale or the data has a problem | Nothing |
| `pnpm lint` | Before committing | Your lint, then `status:doc --check`. Warns (never fails) when a check calls for a change | Nothing |
| `pnpm status:doc --problems` | While upgrading, before the rules are enforced | Lists every data problem and exits 0 | Nothing |
| `pnpm status:doc --notices` | Rarely by hand; the hooks use it | Prints what the checks found that the data does not show yet, one line each | Nothing |

Never edit `docs/api-integration-status.md` by hand; change the data and regenerate.

### Verifying: the smoke layer

| Command | When | What it does | Writes |
|---|---|---|---|
| `pnpm status:smoke` | Any time. Safe | Runs every check against the test backend. Records nothing | `smoke/.last-run.json` (gitignored) |
| `pnpm status:smoke --record` | After you have read a run and updated the statuses it calls for | Same, and records the evidence | `src/data/evidence.ts` (tracked: commit it) |
| `pnpm status:smoke <file>` | Working on one check | Runs one file. Only its entry changes | As above |
| `pnpm status:smoke --project probes` | Only the backend side; no browser needed | Runs the probes only | As above |
| `pnpm status:smoke -g "<text>"` | A subset | Runs checks whose title matches | As above |
| `pnpm status:smoke --ui` / `--headed` | Debugging a check | Playwright's own UI mode, or a visible browser | As above |
| `pnpm status:smoke --if-stale 20h` | In scripts | Skips if a run happened in the last 20 hours | As above |
| `pnpm status:smoke --log` | Unattended runs | Sends output to `smoke/.last-run.log` | As above |

A red run means **a check contradicts the data** (a regression, or an open ask that now passes). It never fails lint and never blocks a merge: read it and decide.

### One-time setup for the smoke layer

| Command | What it does |
|---|---|
| `cp packages/integration-status/smoke/env.example packages/integration-status/smoke/.env` | Then fill in the test backend URL and a **dedicated test account**. Never commit `.env` |
| `pnpm --filter <scope>/integration-status exec playwright install chromium` | The browser for module smokes. Probes need none |

`smoke/.env` settings:

| Variable | For |
|---|---|
| `INTEGRATION_STATUS_API_URL` | The test backend that probes call |
| `INTEGRATION_STATUS_API_TOKEN` | Optional bearer token sent on every probe request |
| `INTEGRATION_STATUS_APP_URL_<APP>` | Where an app runs for its smokes. Default `http://localhost:<dev port>`, so start the app first, or point it at a deployed test app. `<APP>` is the app id in capitals with `-` as `_` |
| `INTEGRATION_STATUS_<APP>_EMAIL` / `_PASSWORD` | Sign-in for screens behind auth, read by `smoke/sign-in.ts` |

### Nightly run (opt-in, per machine)

| Command | What it does |
|---|---|
| `pnpm status:schedule` | Registers a nightly run of this checkout at 02:00 (or at the next sign-in if the machine was off). Windows Task Scheduler only for now |
| `pnpm status:schedule --at 23:30` | Same, at another time |
| `pnpm status:schedule --status` | Says whether it is registered |
| `pnpm status:schedule --remove` | Deletes it |

The nightly run writes only gitignored files (`.last-run.json`, `.last-run.log`). It **never records, commits or pushes**. You see what it found on the local page (the logs icon), in `pnpm status:doc`, as a lint warning, and at the start of your next Claude session. For it to find anything, the apps it smokes must be reachable at that hour: point `INTEGRATION_STATUS_APP_URL_<APP>` at a deployed test app.

---

## Workflows

What happens, and who does it, for each situation. With the plugin installed, Claude does the logging; you can also do it by hand by following the same steps.

### I wired a screen

1. Commit the code: `feat(<app>): wire the <thing>`.
2. Update the module: **connected** if all of it works, **partly connected** if something is held back (link the asks, or add `pending` items), with `endpoints` and a `note`.
3. *With the smoke layer:* write `smoke/modules/<app>/<module-id>.smoke.ts`, run `pnpm status:smoke <file>`, read it.
4. Bump `UPDATED` in `src/data/apps.ts`, run `pnpm status:doc`, make sure `pnpm lint` passes.
5. Commit the log **separately, right after**: `docs(integration-status): log the <thing> checks`, naming the asks added, updated or fixed in the body. With the smoke layer, the checks and `evidence.ts` go in this commit too.

### I found a backend bug, gap, contract mismatch or security hole

1. **Verify it first**: call the endpoint and record what really happens. Don't log from reading the spec alone.
2. Check for an existing ask for the same fault; update it rather than duplicating.
3. Add the ask with `where`, `what`, `why`, `kind`, `priority`, `logged` = today, an `accept` checklist and a first `history` event, and link it from every module it limits (those modules become **blocked** or **partly connected**).
4. *With the smoke layer:* the call you made to verify it becomes its probe, `smoke/asks/<ask-id>.probe.ts`, one `criterion` step per checklist item. It asserts **what the ask asks for**, so it fails today.
5. `pnpm status:doc`, then the log commit.

A product decision blocking a screen is an ask too, with `audience: 'product'` and `kind: 'question'`.

### The backend says it is fixed

1. Mark the ask **claimed**, with `claimed` = today. It still holds its modules up.
2. Check it:
   - *With the smoke layer:* `pnpm status:smoke asks/<ask-id>.probe.ts`. **Fix confirmed** → go on. **Fix not on test yet** → leave it claimed and add a `history` event saying what happened.
   - *Without:* check it on the test backend by hand, then tell Claude what you saw.
3. If it holds: mark it **fixed** with `fixed` = today and an `answer`, and promote the modules it unblocked.
4. `pnpm status:doc`, then the log commit.

### I checked something by hand

No commit triggers this, so say it: "I checked X on staging and it works." Claude removes the `check` item and, if nothing else holds the module back, promotes it. The same goes for a backend deploy or a staging walk-through.

### Running and recording the suite (smoke layer)

1. `pnpm status:smoke`, which records nothing.
2. Read the result. **A check that fails for the wrong reason (401, timeout) says nothing about the status.** Fix the check or the environment first. A screen check whose app isn't running is skipped with the reason, not failed, and leaves nothing behind: start the app and run it again.
3. Change the statuses the result calls for (see [verdicts](#what-a-result-means)). The suite never edits the data: Claude or you do.
4. `pnpm status:smoke --record`, then `pnpm status:doc`.
5. Commit the checks, `src/data/evidence.ts`, the data and the doc together in the log commit.

When a session starts and the hook reports results that need action, Claude tells you what it found and **offers** to update the statuses. It does not change them silently.

### Asking "what's the status?"

Claude reads the data files (not the doc) and answers per app: counts by status, open and claimed asks by priority with where/what/why, what each blocks and who it waits on. With the smoke layer, also what is tested and when, what is not tested, and which results need action.

---

## The smoke layer

Playwright checks in `packages/integration-status/smoke/` that test what the data claims and record what happened. The core package never imports Playwright; it only reads the evidence. Full guide: [`references/smoke.md`](plugins/integration-status-page/skills/integration-status/references/smoke.md).

### Probes and smokes

| | **Probe** | **Smoke** |
|---|---|---|
| Tests | One backend **ask** | One wired **screen** (module) |
| File | `smoke/asks/<ask-id>.probe.ts` | `smoke/modules/<app>/<module-id>.smoke.ts` |
| How | HTTP requests to the test backend. No browser | Opens the screen in a real browser against the running app |
| Asserts | **What the ask asks for**, not what happens today. It is the bug's repro, kept | That real backend data is rendered, not a placeholder or an error |
| Written when | The ask is logged | The screen becomes connected or partly connected |
| Runs for | Every ask that has one | Only connected and partly connected modules; skipped for the rest |
| Read by | Mostly backend engineers: the page shows the exact requests made and what was expected | Both teams |

**A probe** lives through an ask's whole life: while the ask is open it proves the problem is real, when the backend claims a fix it verifies the claim, and after that it guards against regression.

**A smoke** has two jobs: catch a connected screen that has quietly broken, and confirm a partly connected one that has quietly started working. It is deliberately shallow. It opens the screen, asserts that live data is there, and stops.

### What a result means

The entry's status sets what is expected. Checks contain no "expect failure" logic of their own.

| Status | Expected | Pass | Fail |
|---|---|---|---|
| Ask open | Probe fails | **Fixed, not yet marked**: mark it fixed, unblock its modules | As expected |
| Ask claimed | Run to find out | **Fix confirmed**: mark it fixed | **Fix not on test yet**: the fix hasn't reached the test backend |
| Ask fixed | Probe passes | As expected | **Broke again**: find which side broke; fix it or reopen the ask |
| Module connected | Smoke passes | As expected | **Broke again** |
| Module partly connected | Run to find out | **Ready to mark connected** when only `check` items hold it: clear them, mark it connected. As expected while an open or claimed ask or other pending work still holds it | As expected |

*Broke again* and *Fixed, not yet marked* mean the data is wrong or something broke: the page shows them in red as **Broke or changed**. *Fix confirmed* and *Ready to mark connected* are good news that still needs a status change. Those four are **Needs action now**. *Fix not on test yet* is waiting on whoever deploys the fix: amber, not an alarm.

On the page, each tested entry also gets a **test badge** from its last result: **Passing**, **Still failing** (failed, as its status says it should: an open ask, or a screen still held back), one of the verdicts above, or **Not tested**.

### Who writes the checks

**Claude does, as part of logging.** Nothing in the package generates a check. The skill tells Claude to write a probe whenever it logs an ask and a smoke whenever it wires a screen, and the Stop hook sends Claude back once if wiring was committed with no check added. That is how a project ends up with one check per ask and per wired screen.

There are three ways a check can still be missing or weak:

- **Work done outside Claude.** A screen wired or a bug found by hand, and not logged, stays invisible.
- **Hook limits.** The hook only sees commits made in the session, matches wiring by file path, and nudges once. Claude may answer with a one-line reason instead of a check.
- **Quality.** A check can exist and prove little. That is what `strength`, `gaps` and the critique are for.

### What a pass proves, and what it does not

Every check declares:

- **`intent`**: one sentence on what a pass proves. Backend engineers read it on the page.
- **`gaps`**: what a pass does *not* prove. Every check has some; an empty list is flagged.
- **`strength`**, the honest level:

| Strength | A pass proves |
|---|---|
| Responds only (`reachable`) | It answered with the right status code. What came back was not checked. Flagged as weak (amber) |
| Returns real data (`data`) | A field or value the screen needs came back from the backend |
| Does the job (`behaviour`) | The action was done and its result read back |

A probe for an ask with an `accept` checklist runs one `criterion` step per item, so the page shows **Done when** with each item met, not met, or not tried (with the reason).

The page shows the declared gaps under **Not covered by this test**. It also derives a **critique** from each record and shows it under **Worth knowing**:

- No gaps declared
- Strength is only `reachable`
- It needed a retry (flaky, or a slow test backend)
- No request was recorded, so there is no repro to show
- No request matches an endpoint in the ask's `where`, so it may be testing something else
- An open or claimed ask's probe failed with a 401/403, so it is probably failing at sign-in, not on the fault
- It could not reach the server, which says nothing about the status
- It changed data and has no "Clean up" step
- It claims `behaviour` on a single read request
- The evidence is more than 14 days old

### Limits to keep in mind

- **A smoke sees only what the browser sees.** Calls made on the server (BFF routes, server components) are invisible to it, so it asserts what is rendered, not the request chain behind it.
- **The suite runs against a shared test backend**, so it is not a merge gate: a red run never fails lint.
- **One check per ask or module**, usually read-only. Coverage of edge cases, forms and journeys belongs in your e2e tests.

### Safety

Only the **method, path and status** of each request are recorded: no headers, tokens or bodies. Assertion messages are trimmed and token-like strings masked, but don't rely on that: never put a token, password or response body in a check, an assertion message or the data. The evidence is committed and the page has no sign-in. Credentials live in `smoke/.env`, which is gitignored. Checks that change data must end with a step whose title starts with "Clean up".

### Two result files

| File | Tracked | Written by | Read by |
|---|---|---|---|
| `smoke/.last-run.json` | No | Every run, including the nightly one | The local page ("Since the last record"), `pnpm status:doc` and lint (warning), the SessionStart hook |
| `src/data/evidence.ts` | Yes | `--record` only | The doc, the page, the lag rules |

Never edit `evidence.ts` by hand.

---

## The page

`/integration-status` in each app: a 404 unless `INTEGRATION_STATUS_PAGE=on` (read per request, so a restart is enough, not a rebuild), and never indexed. It has no sign-in, which is one more reason nothing secret goes in the data.

### Top of the page

- **A status bar and one tile per module status**, as `count / total` with a one-line meaning. Clicking a tile filters the modules to that status.
- **"The data has N problems"**: a banner listing data problems, instead of the page failing to render. Lint fails on the same problems.
- **Two icons in the header**, each opening a side panel on demand:
  - **Logs** *(smoke layer, local only)*: what the last unrecorded run on this machine found that the committed evidence does not show yet, grouped as *Broke or changed*, *Ready for a status change* and *As expected*. The icon shows how many, in red when something broke. Click an entry to jump to it.
  - **How to read this page** (notes icon): every label drawn as the badge you see on the page, with what it means, who acts and what they do next.

With the smoke layer, two more tiles:

| Tile | Shows | Read it as |
|---|---|---|
| **Automated tests** | "`tested` of `total` have a test", where `total` is the app's wired screens (connected, partly connected) and its backend asks. Below, a bar and legend split all `total` by what the last test found: *Needs action*, *Passing*, *Still failing, as expected*, *Fix not on test yet*, *No test yet* | **Coverage and health in one.** The groups always add up to `total`. *Still failing, as expected* is fine: an open ask's probe should fail until the fix lands. Product asks are left out; a fixed ask counts only if it has a test |
| **Needs action now** | How many recorded results call for a status change or show a break. Red when something broke. Notes any changes the last local run found that are not recorded yet | **Zero** means nothing has broken and every status is up to date |

Clicking either tile opens the Checks tab.

### Tabs

| Tab | Shows |
|---|---|
| **Modules** | As a **list** or a **grid**, with a tab per status and a **waiting on** filter (what is mine?) |
| **Open asks** | Open and claimed asks by priority, with where/what/why, the modules each blocks, and a **Copy ask** button that copies a ticket (with the smoke layer it includes the probe's requests and results, so the ticket arrives with a repro) |
| **Fixed** | Fixed asks, newest first, with their answers. History is never deleted |
| **Checks** *(smoke layer)* | Every check, those that need action first: intent, steps, requests (method, path, status), result, verdict, declared gaps and the critique |

### Badges and the key

Every module and ask carries its status badge. With the smoke layer, it also carries a test badge:

| Badge | Means | Next |
|---|---|---|
| Passing · date | A test ran on the date shown and passed, as the status says | Run it again when it ages |
| Still failing · date | A test ran and failed, as the status says: the ask is not fixed yet, or the screen is still held back. Expected, not an alarm | Nothing; the test says when it starts to pass |
| A verdict (red, green or amber) | The last test calls for a change: see the table above | Act on the verdict |
| Not tested | No test covers it: the status is someone's word | Write the test |

**How to read this page** (the notes icon in the header) opens the key: every label drawn in its own colour, with what it means, who acts and what they do next. The same text is each badge's tooltip and the Key section of the markdown doc.

### Links

`#module-<id>`, `#ask-<id>` and `#check-<id>` jump to one entry. Query parameters restore a view: `?view=grid&status=blocked&waiting=backend`. Share them in tickets and chats.

---

## Hooks

Ship with the plugin; Node, no dependencies. They are on in a repo when `packages/integration-status/src/data` exists, or when `.claude/integration-status.json` does.

| Hook | Does |
|---|---|
| **Stop** | Sends Claude back **once** if a commit in this session wired the API with no later `docs(integration-status)` log commit (or commit touching the data). With the smoke layer, also once if wiring was committed with no check added or changed, or if the suite ran and found something someone should act on now (a break, an unannounced fix, a status to update). Results as expected, and fixes not on test yet, never send it back |
| **SessionStart** | Remembers where the session started. With the smoke layer, on a fresh session, tells Claude what the recorded evidence and the last unrecorded run found, and (if you opted in) that the last run is old |

"Sends back once" means: if Claude is stopped and still has nothing to do, it explains in one line and the stop goes through. A hook error, no git or no config always lets the stop through. Only commits count; uncommitted wiring and commits made outside a Claude session are not seen.

**Check your repo layout.** By default a commit counts as wiring when it changes:

- `apps/*/src/hooks/use-*.ts` (data hooks)
- `apps/*/src/app/api/` (BFF routes)
- or adds an import of `@repo/api-client` (the SDK package) in an app

If yours differs, add `.claude/integration-status.json` at the repo root, as [`references/hook-config.md`](plugins/integration-status-page/skills/integration-status/references/hook-config.md) explains. Without it the hook will not recognise your wiring commits.

**Stale-run reminder (opt-in, per developer):** `{ "staleAfterHours": 20 }` in `.claude/integration-status.local.json` (gitignore it). When the last smoke run is older, SessionStart asks Claude to run the suite in the background.

---

## Upgrade a repo to the current version

Updating the plugin updates the skill and the hooks on your machine, not the files setup copied into a repo. Those stay as they are until you ask, and a repo keeps working as it is, with or without the plugin.

### One ask, from any version

Update the plugin first ([Get a new release](#3-get-a-new-release)), start a new session, then ask Claude in the repo: **"update integration status"**. It works out where the repo stands from `packages/integration-status/package.json` and takes it all the way:

| The package.json has | Claude does | Commits |
|---|---|---|
| No `integrationStatus` field (set up before the data model had a version) | Upgrades the data model, then swaps in the current page, then updates and stamps the files | Three |
| `integrationStatus` but no `plugin` (set up before the stamp) | Moves the repo's own lines into files it owns (`src/data/apps.ts`, `smoke/sign-in.ts`), then updates and stamps the files | One |
| `integrationStatus.plugin` older than the installed plugin | Updates the files | One |
| `integrationStatus.plugin` the same as the installed plugin | Nothing: already current | None |

Every step leaves `pnpm lint` and the type check green, shows its plan first, and writes nothing until you agree. To see where a repo stands without changing anything: `node <skill>/scripts/stamp.mjs --check`.

**Installed the plugin as `integration-status`?** It was renamed to `integration-status-page`. The marketplace maps the old name, so a marketplace update moves your settings; if it doesn't, run the install line again. The skill is now `/integration-status-page:integration-status`; nothing in your repos changes name.

### What an update does to each file

`scripts/update.mjs` compares each of the plugin's files in the repo with the installed plugin's version:

| The repo's file | What happens |
|---|---|
| Unchanged since it was stamped | Replaced with the plugin's version |
| Missing, or new in the plugin | Added |
| Edited in the repo | Never overwritten: Claude shows the difference and merges it with you |
| Dropped from the plugin | Left in place, flagged |

Your own files are never touched: `src/data/` (with `apps.ts`), `smoke/sign-in.ts`, your checks, `smoke/.env`, `package.json` and each app's route. A fix every repo needs goes into the plugin's template, not into one repo's copy. A repo whose UI package keeps components in subfolders (`shared/`, `ui/`) records the import paths once in the lock, and every update reuses them. Details: [`references/update.md`](plugins/integration-status-page/skills/integration-status/references/update.md).

| Command | Does |
|---|---|
| `node <skill>/scripts/stamp.mjs --check` | Which plugin version stamped the repo, and each plugin file: unchanged, edited, missing |
| `node <skill>/scripts/update.mjs` | The plan; writes nothing |
| `node <skill>/scripts/update.mjs --apply` | Writes the replaced and added files and the lock |

### A repo with no version field

Its data model is upgraded in stages, each one commit, each revertible on its own. The first two run as part of the update; the last two are opt-in:

| Stage | Adds | New dependency |
|---|---|---|
| 1. Core | Partly connected, claimed, pending items, waiting on, lag rules, label key | None |
| 2. Page | Grid view, status tabs, filters, key panel | None |
| 3. Smoke (opt-in: "add the smoke layer") | Probes, smokes, evidence, Checks tab | `@playwright/test` |
| 4. Schedule (opt-in, per machine) | Nightly run | None; nothing committed |

Before enforcing the rules, stage 1 runs `pnpm status:doc --problems` and goes through every status that has fallen behind with you, correcting the data in that commit. A `todo` list on a module becomes `pending` items. `#module-<id>` / `#ask-<id>` links keep working. A repo that built its own page takes the plugin's whole in stage 2, since an update replaces the page components from then on; the page needs `success` and `warning` colours in the theme, and Claude adds them if they're missing. Guide: [`references/upgrade-v2.md`](plugins/integration-status-page/skills/integration-status/references/upgrade-v2.md).

### A repo set up before the stamp

Its apps, their names, `UPDATED` and how each app signs in sat inside the plugin's files, so an update couldn't replace them. The first update moves those lines into `src/data/apps.ts` and `smoke/sign-in.ts`, which are the repo's own. Guide: [`references/upgrade-v4.md`](plugins/integration-status-page/skills/integration-status/references/upgrade-v4.md).

### Rolling back

Revert the commit. For the smoke stage also run `pnpm status:schedule --remove` first, then delete the gitignored files left in `smoke/` (`.env`, `.auth/`, `.last-run.*`, `.results/`).

---

## Troubleshooting and FAQ

### Is the smoke layer an e2e suite?

No. It uses the same machinery (Playwright, a real browser, a real test backend), and a module smoke is a thin end-to-end check. But:

| | Smoke layer | An e2e suite |
|---|---|---|
| Purpose | Prove that a status in the data is true | Prove that user journeys work |
| Depth | One shallow check per screen or ask, usually read-only, with declared gaps | Many steps, forms, edge cases |
| A failure means | A check contradicts the data. Sometimes expected: an open ask's probe should fail | Something is broken |
| Gate | Never fails lint or blocks a merge | Usually gates CI |
| Server-side calls | Invisible to a smoke | Depends on the suite |

Keep a real e2e suite for journeys such as sign in, create, edit and pay.

### lint fails with "docs/api-integration-status.md is out of date"

Run `pnpm status:doc` and commit the doc. If it fails instead, it names the entry and the rule; fix the data as it says.

### lint fails naming a module or ask

That is a lag rule. The message says what to do (promote, add the pending item, link the ask, add the date). `pnpm status:doc --problems` lists all of them at once.

### A probe fails with 401 or 403

Probably sign-in, not the fault the ask describes; the page flags it. Check `INTEGRATION_STATUS_API_TOKEN` in `smoke/.env`. For smokes, check the app's credentials and `smoke/sign-in.ts`. Don't change a status on this result.

### A check says it could not reach the server

The test backend is down or unreachable. This says nothing about the status; run it again once it answers. (An app that isn't running at `INTEGRATION_STATUS_APP_URL_<APP>`, default `http://localhost:<dev port>`, no longer fails its screen checks: they are skipped with "<app> is not running at <url>", nothing is recorded for them, and the run lists the apps that were down. Start the app and run them again.)

### "The smoke layer needs @playwright/test"

Run `pnpm install`. For module smokes, also `pnpm --filter <scope>/integration-status exec playwright install chromium`.

### The Stop hook never fires, or fires on the wrong commits

Your wiring lives somewhere other than the defaults, or your SDK package isn't `@repo/api-client`. Set `wiringPaths`, `apiClientImport` and `dataDir` in `.claude/integration-status.json` ([hook-config.md](plugins/integration-status-page/skills/integration-status/references/hook-config.md)). Set `"enabled": false` there to turn the hooks off for a repo.

### `status:doc` errors on `.ts` imports

Node is older than 22.18. Upgrade Node, or run the script with `tsx`.

### The page shows a 404

`INTEGRATION_STATUS_PAGE` isn't `on` in that app's env. Restart the app after setting it. If the app has auth middleware, make sure `/integration-status` is allowed through.

### "Automated tests" is high but things are broken

The headline counts entries that have a test, not tests that pass. Read the bar under it, then **Needs action now** and the Checks tab. A local run that is not recorded yet shows only behind the logs icon.

### Why can't `pnpm status:smoke --record` just update the statuses?

Because a result can be wrong for the wrong reason (a 401, a timeout, a weak check). A person or Claude reads the run, decides, and changes the data; the evidence is recorded after.

---

## Repo layout

```
.claude-plugin/marketplace.json  the marketplace (name, plugin list, version)
plugins/integration-status-page/
  .claude-plugin/plugin.json     name, version
  hooks/                         SessionStart + Stop hooks
  skills/integration-status/
    SKILL.md                     when and how to log, verify, upgrade
    references/
      scaffold.md                set up a new repo
      data-model.md              field rules and examples
      smoke.md                   writing and running checks
      writing.md                 how to word modules, asks and checks
      upgrade-v2.md              a repo with no version field: data model and page
      update.md                  update a repo's plugin files
      upgrade-v4.md              a repo set up before the stamp: its own files
      hook-config.md             per-repo hook settings
    scripts/
      stamp.mjs                  stamp a repo with the version and a lock; --check
      update.mjs                 bring a repo's plugin files up to this version
      lib.mjs                    manifest, lock and fingerprints
    templates/
      manifest.json              which templates are the plugin's and which the repo's
      package/                   the typed package (types, labels, report, evidence, doc)
      ui/                        the page's components
      app-route/                 the /integration-status route
      smoke/                     the Playwright layer
      claude-md-section.md       the logging rule added to a repo's CLAUDE.md
```

What the scaffold puts in your repo:

```
packages/integration-status/
  integration-status.lock.json   fingerprints of the plugin's files, by stamp.mjs
  scripts/write-doc.mjs          pnpm status:doc
  src/
    types.ts  labels.ts  report.ts  evidence.ts  render-doc.ts
    data/                        the repo's own: a plugin update never changes it
      apps.ts                    the app list, names and UPDATED
      <app>.ts  asks.ts  evidence.ts
  smoke/                         only with the smoke layer
    helpers.ts                   probeAsk() and smokeModule()
    sign-in.ts                   the repo's own: how each app signs in
    run.mjs  schedule.mjs  playwright.config.ts  reporter.ts  auth.setup.ts  app-down.ts
    asks/<ask-id>.probe.ts
    modules/<app>/<module-id>.smoke.ts
apps/<app>/src/app/integration-status/page.tsx
packages/ui/src/components/integration-status-*.tsx
docs/api-integration-status.md   generated
```

### The personal skill

A copy of the skill can live at `~/.claude/skills/integration-status/` (no hooks). When the plugin is installed too, both show up; the plugin's is `integration-status-page:integration-status`. After editing the skill here, copy it over again:

```
cp -r plugins/integration-status-page/skills/integration-status ~/.claude/skills/
```

---

## Contributing

The installed plugin is a copy in `~/.claude/plugins/cache/`, not your clone, so editing a clone changes nothing until you point Claude Code at it or push and update.

**Try changes locally.** Install from your clone instead of GitHub:

```
git clone git@github.com:Gideon-dev/claude-plugins.git
claude plugin marketplace remove dev-plugins
claude plugin marketplace add ./claude-plugins
claude plugin install integration-status-page@dev-plugins
```

After each edit run `claude plugin marketplace update dev-plugins` and reload VS Code (or start a new session). Switch back to the GitHub marketplace the same way when you are done.

**Share a change.**

1. Work on a branch and open a pull request; `main` is what everyone installs from.
2. Bump `version` in both `plugins/integration-status-page/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` (patch for fixes, minor for new behaviour, major for breaking changes to the data model or hook config).
3. Use Conventional Commits: `feat(integration-status-page): …`, `fix(integration-status-page): …`, `docs: …`.
4. Test against a throwaway monorepo before merging: scaffold it, run `pnpm status:doc --check`, the type check, the page, and the hooks (see `references/hook-config.md`, "How it decides"). A wrong check in the Stop hook blocks everyone's sessions.
5. After the merge, everyone runs `claude plugin marketplace update dev-plugins`, then `claude plugin update integration-status-page@dev-plugins` (or `/plugin` → Installed → Update now), and starts a new session. To skip this, turn on auto-update for `dev-plugins` under `/plugin` → Marketplaces.

**Every release bumps the version.** Claude Code installs the version in `plugin.json`, not the latest commit: commits merged to `main` without a bump never reach anyone. Bump `plugin.json` and the marketplace entry to the same number in the release commit.

If you also keep the personal skill copy in `~/.claude/skills/integration-status/`, re-copy it after pulling, or delete it and use the plugin only.
