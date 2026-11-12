# Data model and writing rules

Types live in `src/types.ts`. Data lives in `src/data/<app>.ts` (one `AppStatus` per app) and `src/data/asks.ts` (every ask). `src/report.ts` joins them and validates: a duplicate id or a module pointing at an unknown ask throws, which fails `pnpm status:doc --check` and so `pnpm lint`.

## Module

One screen or feature **as the people in a demo see it**, not one per endpoint.

| Field | Rule |
|---|---|
| `id` | kebab-case, unique within the app; the page anchor is `#module-<id>`. Never rename once shared. |
| `area` | The heading it groups under ("Account", "Courses"). Reuse existing areas. |
| `name` | What a PM would call it: "Sign up, verify, sign in, password reset". |
| `status` | `connected` (wired and exercised against the test backend) · `ready` (endpoints exist, not wired) · `blocked` (endpoints exist, an open ask stops the work) · `no-backend` (no endpoint yet). |
| `routes` | App routes, or a place like `shell` for global UI. |
| `endpoints` | SDK function names or `METHOD /path`. Empty for `no-backend`. |
| `note` | One or two sentences: what works, what shows "Not available", and why. Backtick code names. |
| `asks` | Ids of the asks that stop or limit it. |

`connected` with a limiting ask is fine: the screen works, part of it is held back. Use `blocked` only when the ask stops the work.

## Ask

| Field | Rule |
|---|---|
| `id` | kebab-case, unique, stable (page anchor `#ask-<id>`). Name the problem: `profile-update-500`, `catalogue-drafts-public`. |
| `title` | A short imperative or a plain statement of the fault: "Lock down the admin API", "Public catalogue leaks author details". |
| `kind` | `security` · `bug` · `missing` · `contract` (shape/naming/status-code mismatch with the spec) · `environment` (test data, seeding, config) · `question`. |
| `priority` | `urgent` (security hole or blocks a demo) · `high` (blocks a module) · `normal` (limits a module) · `low` (nice to have). |
| `audience` | `backend`, or `product` for decisions no endpoint can fix. |
| `status` / `logged` / `fixed` | `open` or `fixed`; dates as `YYYY-MM-DD`. Set `fixed` with `status: 'fixed'`. Never delete a fixed ask. |
| `where` | Endpoints (`METHOD /path` or SDK name) and screens involved. |
| `what` | **The exact ask**, as something the backend can do: "Return 404, not 500, when the id does not exist." Not a description of the symptom. |
| `why` | **What it breaks for people**: "Learners see a crash page instead of 'Course not found'." Not "because the API is wrong". |
| `details` | Sub-points too long for `what`: repro steps, payloads, the spec line that disagrees. |
| `apps` | Only for apps no linked module covers; apps are otherwise derived from modules. |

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
  details: ['Repro: send `{ "firstName": "Ada" }` with a valid token.'],
}
```

## Before logging, verify

- Call the endpoint (through the app's BFF, or directly against the test backend) and record what actually happens. Do not log an ask from reading the spec alone. If you could not test it, say so in `details`.
- Check whether an ask for the same fault already exists; update it instead of adding a duplicate.
- When an ask is fixed, re-test before marking it, and move the modules it unblocked.

## App entry

`src/data/<app>.ts` exports one `AppStatus`: `id` (in `APP_IDS`), `name`, `port` (local dev port), `summary` (one or two sentences on where the app stands overall; refresh it when the picture changes), `modules`.
