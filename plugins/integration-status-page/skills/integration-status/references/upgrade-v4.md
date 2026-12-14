# Upgrade a repo from v3 to v4

Only when the user asks, or when they agree to an update and the repo was set up by plugin 3.x or earlier (its package has no `integrationStatus.plugin`, or a 3.x one). The data, the checks and the page's behaviour don't change. What changes is who owns which file:

- Up to v3, `types.ts`, `labels.ts`, `report.ts` and `smoke/auth.setup.ts` held lines each repo filled in (its apps, their names, `UPDATED`, how each app signs in). An update could not replace them without losing those lines.
- In v4 those lines live in files the repo owns, `src/data/apps.ts` and `smoke/sign-in.ts`, and every other file setup copied is the plugin's. A lock records each plugin file's fingerprint, so `update.mjs` can replace the ones nobody edited.

One commit. It leaves `pnpm lint`, the type check and `pnpm status:doc --check` green. The repo must already be on schema 2 (`upgrade-v2.md` first if not).

## 1. `src/data/apps.ts`

Create it from `templates/package/src/data/apps.ts`, moving the repo's lines into it unchanged:

| From | What |
|---|---|
| `src/types.ts` | `APP_IDS` |
| `src/labels.ts` | `APP_NAMES` |
| `src/report.ts` | the app data imports, `APPS` and `UPDATED` |

The plugin's `types.ts`, `labels.ts` and `report.ts` re-export all four, so nothing that imports them changes.

## 2. `smoke/sign-in.ts` (smoke layer only)

Create it from `templates/smoke/sign-in.ts` and move the repo's sign-in into `signIn(context)`: the body of `signIn` in `auth.setup.ts` and anything only it uses (two-step codes, session reuse, a signed-in check, lookup tables). Adapt it to `SignInContext`:

| Before | Now |
|---|---|
| the app's base URL, worked out in the file | `context.baseURL` |
| `smoke/.auth/<app>.json` | `context.statePath` |
| `process.env.INTEGRATION_STATUS_<APP>_<NAME>` | `context.credential('<NAME>')` |
| the `browser` from the setup callback | `context.browser` |

Keep the repo's other smoke files (shared helpers its checks import) where they are: they are the repo's own.

## 3. Sort every other difference

Run `node <skill dir>/scripts/update.mjs`. With no lock yet, every plugin file is either `already matches` or `DIFFERS, never stamped`. Compare each one that differs with the plugin's version it prints, and decide as [update.md](update.md) step 2 says:

- A fix or improvement any repo would want: put it in the plugin's template first (and release it), then take the plugin's version.
- Specific to this repo: move it to a file the repo owns, or keep it and leave the file flagged.
- Otherwise: take the plugin's version (copy the printed file over the repo's).

Run the plan again until every file you decided on shows `already matches`.

## 4. Stamp

`node <skill dir>/scripts/update.mjs --apply`. It writes the lock and sets `integrationStatus.plugin` to the plugin's version (only once nothing is left to merge).

Update the repo's `CLAUDE.md` section from `templates/claude-md-section.md`: `UPDATED` is now bumped in `src/data/apps.ts`.

## 5. Verify and commit

`pnpm lint`, the type check, `pnpm status:doc --check`. With the page, open one app's `/integration-status` with the flag on. With the smoke layer, `pnpm status:smoke` (without `--record`): the sign-in step still signs each app in.

Commit: `refactor(integration-status): move to the v4 layout and stamp the plugin files`. After the commit, `stamp.mjs --check` shows every file `unchanged`.
