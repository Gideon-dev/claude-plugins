# Scaffold into a new repo

Templates are in `../templates/` (relative to this file). Copy them, fill the placeholders, and adapt to the repo; they assume a pnpm/Turborepo monorepo with Next.js App Router apps and a shared shadcn UI package. Read the repo's own conventions (CLAUDE.md, lint config, tsconfig packages) first and follow them where they differ.

## What is whose

`templates/manifest.json` lists which template files are the plugin's and which the repo's. The repo owns `src/data/` (including `apps.ts`), `smoke/sign-in.ts`, its checks (`smoke/asks/`, `smoke/modules/`), `smoke/.env`, `package.json`, `tsconfig.json` and each app's route. Everything else copied from the templates is the plugin's: keep the repo's changes out of it, so a plugin update can replace it. When a plugin file has to change for this repo, change the template in the plugin instead.

## Placeholders

| Placeholder | Example | Where |
|---|---|---|
| `__SCOPE__` | `@repo` | every template |
| `__UI_IMPORT__` | `@repo/ui/components` (or `@repo/ui/components/shared`) | `ui/*.tsx`, route: where the page components import each other from |
| `__PRIMITIVES_IMPORT__` | `@repo/ui/components` (or `@repo/ui/components/ui`) | `ui/*.tsx`: where the shadcn primitives (accordion, button, input, sheet, tabs) are imported from |
| `__TSCONFIG__` | `@repo/typescript-config/internal-package.json` | `package/tsconfig.json` |
| `__TYPESCRIPT_VERSION__` | the version the other packages pin | `package/package.json` |
| `__APP_ID__` | `learner` | `data/apps.ts`, data file, route (repeat the entry per app) |
| `__APP_CONST__` | `LEARNER` | data file, `data/apps.ts` |
| `__APP_NAME__` | `Learner app` | data file, `data/apps.ts` |
| `__APP_PORT__` | `3002` | data file |
| `__TODAY__` | `YYYY-MM-DD` | `data/apps.ts` |
| `__APP_ENV__` | `LEARNER` (the app id in capitals, `-` as `_`) | `smoke/env.example` (smoke layer only) |

After filling, search the new files for `__` to make sure none is left.

## 0. Detect

- **Scope**: the workspace package prefix (`@repo`, `@acme`). Placeholder `__SCOPE__`.
- **Apps**: each folder under `apps/` with its `package.json` name and dev port (from its `dev` script, `-p`/`--port`). For each: id (folder name, kebab-case), display name (ask the user if unclear), port.
- **UI package**: does `packages/ui` exist with shadcn `button`, `tabs`, `accordion`, `input`, `sheet` and `lib/utils` (`cn`)? If one is missing, add it with the shadcn CLI for that package. If there is no shared UI package at all, ask whether to skip the page (doc only) or put the components in each app.
- **TypeScript config package**: the shared tsconfig to extend (`__SCOPE__/typescript-config/…`). Placeholder `__TSCONFIG__`.
- **Node**: `scripts/write-doc.mjs` runs `.ts` directly; it needs Node 22.18+ (or 23.6+). If older, run it with `tsx` instead and say so.
- **API client**: the SDK package the apps import (for the hook config).

## 1. The package: `packages/integration-status`

Copy `templates/package/` there. Then:

- Replace `__SCOPE__` and `__TSCONFIG__` everywhere.
- `src/data/apps.ts`: `APP_IDS` lists every app id, `APP_NAMES` names each, `APPS` imports each app's data file, `UPDATED` is today.
- `src/data/<app-id>.ts`: one per app from `src/data/app.ts.template` (then delete the template). Constant name in SCREAMING_SNAKE (`LEARNER`, `SUPER_ADMIN`).
- `src/data/asks.ts` and `src/data/evidence.ts`: start empty (`[]`).
- `package.json`: the `integrationStatus` field marks the repo as schema 2; `layers` lists what is installed (`core`, `page`, and `smoke` after step 6). Remove `page` if step 3 is skipped.
- Add `typescript` to devDependencies at the version the other packages use.

**Fill the modules now.** Walk each app's routes (`src/app/**/page.tsx`) and features, and list every screen as a module with an honest status: `connected` only if it calls the backend today and all of it works, `partial` if it is wired with something held back (say what, in `asks` or `pending`), `ready` if the SDK has its endpoints, `no-backend` otherwise. A status page that starts empty is never filled.

## 2. Repo wiring

- Root `package.json` scripts:
  - `"status:doc": "node --disable-warning=ExperimentalWarning packages/integration-status/scripts/write-doc.mjs"`
  - append `&& pnpm status:doc --check` to the `lint` script.
- `prettier` should be a root devDependency (the script formats the doc with the repo's config; it falls back to unformatted output without it).
- Run `pnpm install`, then `pnpm status:doc` to create `docs/api-integration-status.md`.

## 3. The page (when there is a UI package)

- Copy `templates/ui/*.tsx` into the UI package's components folder (`packages/ui/src/components/` by default; a repo that keeps compositions in a subfolder such as `shared/` uses that), replacing `__SCOPE__`, `__UI_IMPORT__` (the import path of that folder) and `__PRIMITIVES_IMPORT__` (the import path of the shadcn primitives; often `…/components/ui` when they are vendored in a subfolder). Never edit the copied files to change an import: a different layout is what these placeholders are for. The page needs `lucide-react` in the UI package. The page colours statuses with the theme tokens `success` (connected, partly connected) and `warning` (blocked), beside the stock shadcn `primary`, `destructive` and `muted`. Many shadcn themes have no `success` or `warning`: then Tailwind generates nothing for them and every status renders black and white, with no error. Check the UI package's CSS and, if they are missing, add `--success` and `--warning` to `:root` and `.dark` and map them (`--color-success: var(--success);` and the same for warning) in `@theme inline`. A neutral theme's `primary` is near black, so "Ready to wire" stays dark there; that is expected. Make sure the UI package's `package.json` exports resolve `@scope/ui/components/<name>`, and add `"__SCOPE__/integration-status": "workspace:*"` to its dependencies.
- The components use the tokens `success`, `warning`, `primary`, `destructive`, `muted`. If the theme has no `--success`/`--warning` (shadcn default does not), add them to the shared theme with values each app can override; never hard-code colours.
- For each app: copy `templates/app-route/page.tsx` to `apps/<app>/src/app/integration-status/page.tsx` (adjust if the app's routes live elsewhere), set the app id, add `__SCOPE__/integration-status` to the app's dependencies and to `transpilePackages` in `next.config`, and add `INTEGRATION_STATUS_PAGE=` to the app's `.env.example` with a comment ("on" shows /integration-status).
- If the Next.js version has no `connection()` in `next/server`, use `export const dynamic = 'force-dynamic'` instead.
- The route reads `smoke/.last-run.json` from `../../packages/integration-status` relative to the app; adjust the path if the package lives elsewhere. It is harmless without the smoke layer.
- If the app has auth middleware/proxy, make sure `/integration-status` is reachable when the flag is on (decide with the user whether it should require sign-in).

## 4. Rules in the repo

- Add `templates/claude-md-section.md` to the repo's `CLAUDE.md` (create a short one if missing), filling the placeholders. This keeps the logging rule in the repo for sessions without this skill.
- If the hook defaults do not match the repo (different SDK package name, hooks folder, data folder), write `.claude/integration-status.json` from `templates/hook-config.json`. See `hook-config.md`.

## 5. Verify the core and the page

- `pnpm status:doc` then `pnpm status:doc --check` (exit 0), `pnpm lint`, `pnpm check-types` (or the repo's equivalents).
- Start one app with `INTEGRATION_STATUS_PAGE=on` and open `/integration-status`; without the flag it must 404. Try the list and the grid, a status tab, the "waiting on" filter, and the two header icons: the logs panel (smoke layer) and the "How to read this page" panel.
- **Stamp the repo.** Format the copied files with the repo's formatter first (the commit hook would change them after the stamp otherwise), then run `node <skill dir>/scripts/stamp.mjs` from the repo root (`--package` / `--ui` if the package or the page components live elsewhere, and `--ui-import` / `--primitives-import` with the values used for the two import placeholders when they are not `<scope>/ui/components`; the lock remembers them, so updates fill them the same way). It writes `packages/integration-status/integration-status.lock.json` (each plugin file, fingerprinted) and sets `integrationStatus.plugin` to this plugin's version. Commit the lock with the package. After the commit, `stamp.mjs --check` must show every file `unchanged`.
- Commit as the repo's rules say (for example `feat(integration-status): add the integration status package and page`), asking first if required.

## 6. The smoke layer (optional: ask first)

Ask once: "Add the smoke layer (Playwright checks that test what the data claims)?" If no, stop here; it can be added later with this step.

- Copy `templates/smoke/` to `packages/integration-status/smoke/`. Rename `gitignore.template` to `.gitignore`. Fill `__APP_ENV__` in `env.example` (one block per app). Leave the two `*.template` examples until the first real checks exist, then delete them.
- `packages/integration-status/package.json`: add `@playwright/test` and `@types/node` to devDependencies (the versions the repo already uses, if any), and `"smoke"` to `integrationStatus.layers`. `tsconfig.json`: `"include": ["src", "smoke"]`, and make sure Node types are available to it.
- Root `package.json` scripts:
  - `"status:smoke": "node --disable-warning=ExperimentalWarning packages/integration-status/smoke/run.mjs"`
  - `"status:schedule": "node packages/integration-status/smoke/schedule.mjs"`
- If the repo's lint or format step covers the package, exclude `smoke/.results` and `smoke/.auth`.
- `pnpm install`. For module smokes, also `pnpm --filter <scope>/integration-status exec playwright install chromium` (probes need no browser).
- With the user: copy `smoke/env.example` to `smoke/.env` and fill in the test backend URL and a **dedicated test account**. Never commit it. If screens are behind sign-in, fill `signIn` in `smoke/sign-in.ts` for those apps.
- Write the first two checks together (see `smoke.md`): a probe for one open ask, a smoke for one connected module.
- Do **not** run `pnpm status:schedule`. It is each developer's own choice; mention that it exists.

Verify: `pnpm status:smoke` runs and writes `smoke/.last-run.json`; `git status` shows nothing from it. `pnpm status:smoke --record` writes `src/data/evidence.ts`; `pnpm status:doc` then `--check` exits 0 (or names a status to change: change it). The page shows the Checks tab and a badge on the checked module and ask. Search `evidence.ts` for the token and for any response field: neither may be there.

Stamp again (`stamp.mjs`, after formatting) so the lock covers the smoke files.

Commit: `feat(integration-status): add the smoke layer`.
