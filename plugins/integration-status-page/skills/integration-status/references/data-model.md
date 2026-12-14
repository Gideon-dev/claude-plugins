# Data model and writing rules

How to word all of this so both engineers and non-technical staff can act on it: [writing.md](writing.md).

Types live in `src/types.ts`. Data lives in `src/data/`: `apps.ts` (the app ids, names, the `APPS` map and `UPDATED`), `<app>.ts` (one `AppStatus` per app) and `asks.ts` (every ask). Everything in `src/data/` is the repo's own; the rest of the package is the plugin's. `src/report.ts` joins them and validates (`problems()`): a duplicate id, a module pointing at an unknown ask, a malformed date, or a status that has fallen behind its own reasons fails `pnpm status:doc --check` and so `pnpm lint`. `src/data/evidence.ts` holds what the smoke layer recorded; never edit it by hand.

## Module

One screen or feature **as the people in a demo see it**, not one per endpoint.

| Field | Rule |
|---|---|
| `id` | kebab-case, unique within the app; the page anchor is `#module-<id>`. Never rename once shared. |
| `area` | The heading it groups under ("Account", "Courses"). Reuse existing areas. |
| `name` | What a PM would call it: "Sign up, verify, sign in, password reset". |
| `status` | `connected` (wired, and it works against the test backend) · `partial` (wired, part of it held back) · `ready` (endpoints exist, not wired) · `blocked` (endpoints exist, an ask stops the work) · `no-backend` (no endpoint yet). |
| `routes` | App routes, or a place like `shell` for global UI. |
| `endpoints` | SDK function names or `METHOD /path`. Empty for `no-backend`. |
| `note` | One or two sentences: what works, what shows "Not available", and why. Backtick code names. |
| `asks` | Ids of the asks that stop or limit it. |
| `pending` | Why a `partial` module is not `connected`, beyond its asks. Each item: `what` (one sentence) and `owner`: `frontend` (code still to write: mock data to replace, a field to wire) or `check` (should work; needs a browser or staging check). |

Choosing between them:

- `connected`: everything on the screen works against the test backend. A low-priority ask may still be linked.
- `partial`: it is wired and usable, but something is held back. **Say what**: an open or claimed ask, a `frontend` item, or a `check` item. A `partial` module with no reason fails lint.
- `blocked`: an ask stops the work altogether. With no open or claimed ask linked, it fails lint.

### Who it is waiting on (derived, never written)

Shown as chips on the page and a column in the doc: `Backend` / `Product` for each linked open ask (from its `audience`), `Check` for each claimed ask and `check` item, `Frontend` for each `frontend` item and for a `ready` module, `Backend` for a `no-backend` module. More than one is normal.

### Statuses that have fallen behind fail lint

| The data says | `pnpm status:doc` says |
|---|---|
| `partial`, no open or claimed ask, no `pending` | nothing holds it back: promote to `connected`, or say what is pending |
| `partial`, only `check` items, and a recorded passing smoke | verified on that date: remove the items and promote |
| `blocked`, no open or claimed ask | blocked by nothing |
| `connected` with `pending` items | make it `partial`, or remove the items |
| ask `claimed`, and its recorded probe passed | mark it fixed |
| ask `fixed` with no `fixed` date, `claimed` with no `claimed` date | add the date |

`pnpm status:doc --problems` lists them all without failing.

## Ask

| Field | Rule |
|---|---|
| `id` | kebab-case, unique, stable (page anchor `#ask-<id>`). Name the problem: `profile-update-500`, `catalogue-drafts-public`. |
| `title` | A short imperative or a plain statement of the fault: "Lock down the admin API", "Public catalogue leaks author details". |
| `kind` | `security` · `bug` · `missing` · `contract` (shape/naming/status-code mismatch with the spec) · `environment` (test data, seeding, config) · `question`. |
| `priority` | `urgent` (security hole or blocks a demo) · `high` (blocks a module) · `normal` (limits a module) · `low` (nice to have). |
| `audience` | `backend`, or `product` for decisions no endpoint can fix. |
| `status` / `logged` / `claimed` / `fixed` | `open` → `claimed` (the backend says it is fixed; nobody has checked; it still holds its modules up) → `fixed` (checked on the test backend, or for a contract-only ask, visible in the spec). Dates as `YYYY-MM-DD`; set `claimed` and `fixed` with their status. Never delete a fixed ask. |
| `where` | Endpoints (`METHOD /path` or SDK name) and screens involved. |
| `what` | **The exact ask**, as something the backend can do: "Return 404, not 500, when the id does not exist." Not a description of the symptom. |
| `why` | **What it breaks for people**: "Learners see a crash page instead of 'Course not found'." Not "because the API is wrong". |
| `accept` | **Done when**: the checklist that closes the ask, 1–8 items. Each item is one result someone can observe ("A ticket comes with its `reference` and `attachments`"), not a task. The probe runs one `criterion` step per item, worded exactly the same, and the page ticks each one met, not met or not tried. A product ask's items are the decisions that would close it; no probe ticks them, so the page shows empty boxes "ticked off by hand". |
| `dependsOn` | Ask ids this one waits on (a deploy, another fix). Rendered as links; the other ask lists this one under "Waiting on this". Say it here, not only in prose. |
| `history` | Dated events, **newest first**: `{ date, text }`. Logged, re-checked, claimed, reopened, what a probe run showed. One or two sentences each, with numbers. Lint fails on a bad date or the wrong order. |
| `details` | Older asks only: sub-points too long for `what`. New asks put dated facts in `history` and the closing conditions in `accept`. |
| `answer` | Once fixed or decided: what the answer was, in a sentence. Shown in the Fixed list. |
| `apps` | Only for apps no linked module covers; apps are otherwise derived from modules. |
| `refs` | Optional: where the history lives outside this data (a ticket id, a gap-doc item, a doc path). Shown in the doc beside the ask. |

### Good and bad

Bad: `what: 'The update endpoint is broken.'` / `why: 'It returns 500.'`

Good:
```ts
{
  id: 'profile-update-500',
  title: 'Profile update fails with a 500',
  kind: 'bug',
  priority: 'high',
  audience: 'backend',
  status: 'open',
  logged: '2026-01-15',
  where: ['PATCH /api/users/me', '/settings/profile'],
  what: 'Accept a partial body on `PATCH /api/users/me`; today any request without `phone` returns 500.',
  why: 'People cannot change their name or photo without also re-entering their phone number, and the error gives them no hint.',
  accept: [
    'Saving the profile without `phone` succeeds',
    'The new first name reads back from the profile',
  ],
  history: [
    {
      date: '2026-01-20',
      text: 'Re-checked on test: still 500 for any body without `phone`; a body with `phone` saves.',
    },
    {
      date: '2026-01-15',
      text: 'Found while wiring Settings › Profile: sending only `firstName` answers 500.',
    },
  ],
}
```

## Before logging, verify

- Call the endpoint (through the app's BFF, or directly against the test backend) and record what actually happens. Do not log an ask from reading the spec alone. If you could not test it, say so in its `history`.
- Check whether an ask for the same fault already exists; update it instead of adding a duplicate.
- Every re-check, claim and reopening gets a `history` event with its date and what it showed.
- When the backend says an ask is fixed, mark it `claimed`, not `fixed`. Re-test (run its probe if it has one), then mark it `fixed` and move the modules it unblocked. A fix is not a fix until someone has checked it.
- With the smoke layer, the call you made to verify an ask is its probe: keep it in `smoke/asks/<ask-id>.probe.ts` (see `smoke.md`).

## App entry

`src/data/<app>.ts` exports one `AppStatus`: `id` (in `APP_IDS`), `name`, `port` (local dev port), `summary`, `modules`.

`summary` is the paragraph under the app's name. Write it for someone who has never seen the app: who uses it and what it covers, named the way they see it, then one line on what mainly holds it back. Three or four sentences. Leave out what the page already shows: module counts, what the statuses mean, per-module detail, how each thing was checked, dated QA notes and links to hand-over files. Refresh it when the app gains an area or what holds it back changes.

> The app lecturers use to build and teach courses: the course builder, the question bank and review queue, grading, messages, students and analytics, live sessions over Zoom, and earnings and payouts. Lecturers sign up on their own or join an institution through an invite. Every area reads the real backend; what is held back mostly waits for the next backend release to reach test.
