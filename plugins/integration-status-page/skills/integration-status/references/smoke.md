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

**Run, read, then record.** Run without `--record` first and read the result. A check that failed for the wrong reason (a sign-in that dropped, a timeout, a wrong path) says nothing about the status: fix the check or the environment, run again, and only then `--record`. Recording a wrong result puts a false "Broke again" into committed data.

**An app that is not running is skipped, not failed.** Before each screen check the helper asks whether anything listens at the app's address (only a refused connection counts as down; a slow answer from a compiling dev server counts as up). If the app is down, the check is skipped with "<app> is not running at <url>; start it to run this check", nothing is recorded for it, any earlier unrecorded result for it is dropped from the last run, and the run ends by listing the apps that were down.

## Settings: `smoke/.env` (gitignored)

Copy `smoke/env.example`. `INTEGRATION_STATUS_API_URL` is the test backend for probes; `INTEGRATION_STATUS_API_TOKEN` is an optional bearer token; `INTEGRATION_STATUS_APP_URL_<APP>` is where an app runs for module smokes (default `http://localhost:<dev port>`, so start the app first or point this at a deployed one). Sign-in for screens behind auth is the repo's own code in `smoke/sign-in.ts` (`auth.setup.ts` calls it for each app), with a dedicated test account.

## Writing a probe

One file per ask: `smoke/asks/<ask-id>.probe.ts`. Assert **what the ask asks for**, not what happens today.

When the ask has an `accept` checklist, write **one `criterion` per item**, its text word for word the same as the item (the helper refuses any other text):

```ts
import { NotTried, expect, probeAsk } from '../helpers';

probeAsk(
  'profile-update-500',
  {
    intent:
      'Passes when a profile saves without `phone` and the new first name reads back.',
    gaps: ['Only `firstName` is tried.'],
    strength: 'behaviour',
  },
  async ({ request, criterion }) => {
    const before = await request.get('/api/users/me');
    const { firstName } = (await before.json()) as { firstName: string };
    try {
      await criterion('Saving the profile without `phone` succeeds', async () => {
        const response = await request.patch('/api/users/me', {
          data: { firstName: 'Ada' },
        });
        expect(response.status(), 'PATCH without phone').toBe(200);
        return 'saved without phone';
      });
      await criterion('The new first name reads back from the profile', async () => {
        const response = await request.get('/api/users/me');
        if (response.status() === 404) throw new NotTried('no profile on test');
        const body = (await response.json()) as { firstName: string };
        expect(body.firstName, 'firstName after saving').toBe('Ada');
        return 'first name reads back';
      });
    } finally {
      await request.patch('/api/users/me', { data: { firstName } });
    }
  },
);
```

Each criterion body returns a short note of what it found ("682 of 715 served"), fails (an `expect`) when the item is not met, or throws `NotTried` with the reason when there is nothing to try it on (no record of that kind on test, a write that would spend money). The probe carries on to the next item either way and fails at the end, naming the items not met. The page and the doc tick each item: met, not met, or not tried with the reason. Notes are recorded: never put a body, token or password in one.

An ask with no `accept` list uses plain `step('…', …)` calls, as before.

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
- **`strength`**, the honest level. The page calls them:
  - `reachable` — **Responds only**: just the status code was checked, not what came back. Flagged as weak (amber): a pass does not show the data is right.
  - `data` — **Returns real data**: a field or value the screen needs is asserted ("`department` reads back").
  - `behaviour` — **Does the job**: the action is done and its result confirmed by reading it back.
- **Steps**: wrap each stage in `step('…', …)`. The titles are the explanation people read; write them as plain sentences.
- **Read-only where possible.** If it changes data, add a step whose title starts with "Clean up" that puts it back.
- **Assert on status codes and on the presence or type of fields**, with a label: `expect(response.status(), 'PATCH without phone').toBe(200)`. Never assert whole bodies: the assertion message is recorded.
- **No secrets, ever**: no tokens or passwords in the check, no bodies printed. Only method, path and status of each request are recorded; the message is trimmed and token-like strings are masked, but do not rely on that.
- **A smoke asserts what is rendered.** The browser only sees calls the page makes itself; calls made on the server (BFF routes, server components) are invisible to it.
- **One check per ask or module.** Its id is the ask's or module's id.

## What the page derives (the critique)

The declared gaps show under "Not covered by this test". These warnings show separately under "Worth knowing", recomputed on every render:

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
| `smoke/.last-run.json` | No | every run | the local page (the logs icon), `pnpm status:doc` and lint (warning), the SessionStart hook |
| `src/data/evidence.ts` | Yes | `--record` only | the doc, the page, the lag rules |

Never edit `evidence.ts` by hand. An unattended run (scheduled, or in the background) never records, commits or pushes.

## The nightly run (opt-in, per machine)

`pnpm status:schedule` registers a Windows Task Scheduler task for this checkout: nightly at 02:00, or at the next sign-in if the machine was off. It runs `run.mjs --if-stale 20h --log`, so its output goes to `smoke/.last-run.log`. Nothing registers it for you, and `--remove` deletes it. macOS and Linux are not supported yet; the command says so and exits.

For the task to find anything, the apps it smokes must be reachable at that hour: set `INTEGRATION_STATUS_APP_URL_<APP>` to a deployed test app, or it will only report that it could not reach the server.

Separately, a developer can ask Claude to be told at session start when the last run is old: `{ "staleAfterHours": 20 }` in `.claude/integration-status.local.json` (gitignored).
