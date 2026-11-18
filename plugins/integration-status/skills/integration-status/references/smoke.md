# The smoke layer

Optional. Playwright checks in `packages/integration-status/smoke/` that test what the data claims, and record what happened so the page can show it. The core in `src/` never imports Playwright; it only reads the evidence.

## Scripts

| Command | What it does |
|---|---|
| `pnpm status:smoke` | Runs every check. Writes `smoke/.last-run.json` (gitignored). Records nothing |
| `pnpm status:smoke --record` | Same, and writes `src/data/evidence.ts` (tracked) |
| `pnpm status:smoke <file>` / `--project probes` / `-g <text>` | Runs some checks; only their entries change |
| `pnpm status:smoke --ui` / `--headed` | Playwright's own debugging modes |
| `pnpm status:smoke --if-stale 20h` | Skips when a run happened in the last 20 hours |
| `pnpm status:schedule` | Opt-in nightly run on this machine (Windows only for now). `--status`, `--remove`, `--at 02:00` |

A red run means a check contradicts the data. It never fails lint.

## Settings: `smoke/.env` (gitignored)

Copy `smoke/env.example`. `INTEGRATION_STATUS_API_URL` is the test backend for probes; `INTEGRATION_STATUS_API_TOKEN` is an optional bearer token; `INTEGRATION_STATUS_APP_URL_<APP>` is where an app runs for module smokes (default `http://localhost:<dev port>`, so start the app first or point this at a deployed one). Sign-in for screens behind auth is set up in `smoke/auth.setup.ts`, with a dedicated test account.

## Writing a probe

One file per ask: `smoke/asks/<ask-id>.probe.ts`. Assert **what the ask asks for**, not what happens today.

```ts
import { expect, probeAsk } from '../helpers';

probeAsk(
  'profile-update-500',
  {
    intent: '`PATCH /api/users/me` accepts a body without `phone`.',
    gaps: ['Only `firstName` is tried.'],
    strength: 'behaviour',
  },
  async ({ request, step }) => {
    const before = await step('Read the profile', async () => {
      const response = await request.get('/api/users/me');
      expect(response.status(), 'GET /api/users/me').toBe(200);
      return (await response.json()) as { firstName: string };
    });
    await step('Update the first name only', async () => {
      const response = await request.patch('/api/users/me', {
        data: { firstName: 'Ada' },
      });
      expect(response.status(), 'PATCH without phone').toBe(200);
    });
    await step('Clean up: restore the first name', async () => {
      await request.patch('/api/users/me', {
        data: { firstName: before.firstName },
      });
    });
  },
);
```

## Writing a module smoke

One file per module: `smoke/modules/<app-id>/<module-id>.smoke.ts`.

```ts
import { expect, smokeModule } from '../../helpers';

smokeModule(
  'learner',
  'catalogue',
  {
    intent: 'The catalogue page lists real course titles from the backend.',
    gaps: ['Does not open a course.', 'Does not check paging.'],
    strength: 'data',
  },
  async ({ page, step }) => {
    await step('Open the catalogue', async () => {
      await page.goto('/courses');
      await expect(page.getByRole('heading', { name: 'Courses' })).toBeVisible();
    });
    await step('It lists a real course, not a placeholder', async () => {
      await expect(page.getByRole('listitem').first()).toBeVisible();
      await expect(page.getByText('Not available')).toHaveCount(0);
    });
  },
);
```

A smoke only runs for `connected` and `partial` modules; it is skipped for the rest.

## Rules for a good check

- **`intent`**: one sentence, what a pass proves. It is read by backend engineers on the page.
- **`gaps`**: what a pass does not prove. Every check has some. An empty list is flagged.
- **`strength`**, the honest level:
  - `reachable`: it responds. Flagged as weak.
  - `data`: real data from the backend is asserted.
  - `behaviour`: the action is done and its result confirmed.
- **Steps**: wrap each stage in `step('…', …)`. The titles are the explanation people read; write them as plain sentences.
- **Read-only where possible.** If it changes data, add a step whose title starts with "Clean up" that puts it back.
- **Assert on status codes and on the presence or type of fields**, with a label: `expect(response.status(), 'PATCH without phone').toBe(200)`. Never assert whole bodies: the assertion message is recorded.
- **No secrets, ever**: no tokens or passwords in the check, no bodies printed. Only method, path and status of each request are recorded; the message is trimmed and token-like strings are masked, but do not rely on that.
- **A smoke asserts what is rendered.** The browser only sees calls the page makes itself; calls made on the server (BFF routes, server components) are invisible to it.
- **One check per ask or module.** Its id is the ask's or module's id.

## What the page derives (the critique)

Shown under "What a pass does not prove", after the declared gaps, and recomputed on every render:

- no gaps declared
- strength is `reachable`
- it needed a retry (flaky, or a slow test backend)
- no request was recorded
- no request matches an endpoint in the ask's `where`
- an open or claimed ask's probe failed with a 401/403 (probably sign-in, not the fault)
- it could not reach the server
- it changed data and has no clean-up step
- declared `behaviour` on a single read request
- the evidence is more than 14 days old (page only)

If a warning is right, fix the check. If it is wrong for this case, say why in `gaps`.

## Two files

| File | Tracked | Written by | Read by |
|---|---|---|---|
| `smoke/.last-run.json` | No | every run | the local page ("Since the last record"), `pnpm status:doc` and lint (warning), the SessionStart hook |
| `src/data/evidence.ts` | Yes | `--record` only | the doc, the page, the lag rules |

Never edit `evidence.ts` by hand. An unattended run (scheduled, or in the background) never records, commits or pushes.

## The nightly run (opt-in, per machine)

`pnpm status:schedule` registers a Windows Task Scheduler task for this checkout: nightly at 02:00, or at the next sign-in if the machine was off. It runs `run.mjs --if-stale 20h --log`, so its output goes to `smoke/.last-run.log`. Nothing registers it for you, and `--remove` deletes it. macOS and Linux are not supported yet; the command says so and exits.

For the task to find anything, the apps it smokes must be reachable at that hour: set `INTEGRATION_STATUS_APP_URL_<APP>` to a deployed test app, or it will only report that it could not reach the server.

Separately, a developer can ask Claude to be told at session start when the last run is old: `{ "staleAfterHours": 20 }` in `.claude/integration-status.local.json` (gitignored).
