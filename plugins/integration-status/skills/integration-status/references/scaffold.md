# Scaffold into a new repo

Templates are in `../templates/` (relative to this file). Copy them, fill the placeholders, and adapt to the repo; they assume a pnpm/Turborepo monorepo with Next.js App Router apps and a shared shadcn UI package. Read the repo's own conventions (CLAUDE.md, lint config, tsconfig packages) first and follow them where they differ.

## Placeholders

| Placeholder | Example | Where |
|---|---|---|
| `__SCOPE__` | `@repo` | every template |
| `__TSCONFIG__` | `@repo/typescript-config/internal-package.json` | `package/tsconfig.json` |
| `__TYPESCRIPT_VERSION__` | the version the other packages pin | `package/package.json` |
| `__APP_ID__` | `learner` | `types.ts`, `labels.ts`, `report.ts`, data file, route (repeat the entry per app) |
| `__APP_CONST__` | `LEARNER` | data file, `report.ts` |
| `__APP_NAME__` | `Learner app` | data file, `labels.ts` |
| `__APP_PORT__` | `3002` | data file |
| `__TODAY__` | `YYYY-MM-DD` | `report.ts` |

After filling, search the new files for `__` to make sure none is left.

## 0. Detect

- **Scope**: the workspace package prefix (`@repo`, `@acme`). Placeholder `__SCOPE__`.
- **Apps**: each folder under `apps/` with its `package.json` name and dev port (from its `dev` script, `-p`/`--port`). For each: id (folder name, kebab-case), display name (ask the user if unclear), port.
- **UI package**: does `packages/ui` exist with shadcn `button`, `tabs`, `accordion`, `input` and `lib/utils` (`cn`)? If one is missing, add it with the shadcn CLI for that package. If there is no shared UI package at all, ask whether to skip the page (doc only) or put the components in each app.
- **TypeScript config package**: the shared tsconfig to extend (`__SCOPE__/typescript-config/…`). Placeholder `__TSCONFIG__`.
- **Node**: `scripts/write-doc.mjs` runs `.ts` directly; it needs Node 22.18+ (or 23.6+). If older, run it with `tsx` instead and say so.
- **API client**: the SDK package the apps import (for the hook config).

## 1. The package: `packages/integration-status`

Copy `templates/package/` there. Then:

- Replace `__SCOPE__` and `__TSCONFIG__` everywhere.
- `src/types.ts`: `APP_IDS` lists every app id.
- `src/labels.ts`: `APP_NAMES` has every app.
- `src/data/<app-id>.ts`: one per app from `src/data/app.ts.template` (then delete the template). Constant name in SCREAMING_SNAKE (`LEARNER`, `SUPER_ADMIN`).
- `src/report.ts`: import every app constant and list it in `APPS`; set `UPDATED` to today.
- `src/data/asks.ts`: starts empty (`[]`).
- Add `typescript` to devDependencies at the version the other packages use.

**Fill the modules now.** Walk each app's routes (`src/app/**/page.tsx`) and features, and list every screen as a module with an honest status: `connected` only if it calls the backend today, `ready` if the SDK has its endpoints, `no-backend` otherwise. A status page that starts empty is never filled.

## 2. Repo wiring

- Root `package.json` scripts:
  - `"status:doc": "node --disable-warning=ExperimentalWarning packages/integration-status/scripts/write-doc.mjs"`
  - append `&& pnpm status:doc --check` to the `lint` script.
- `prettier` should be a root devDependency (the script formats the doc with the repo's config; it falls back to unformatted output without it).
- Run `pnpm install`, then `pnpm status:doc` to create `docs/api-integration-status.md`.

## 3. The page (when there is a UI package)

- Copy `templates/ui/*.tsx` into `packages/ui/src/components/`, replacing `__SCOPE__`. Make sure the UI package's `package.json` exports resolve `@scope/ui/components/<name>`, and add `"__SCOPE__/integration-status": "workspace:*"` to its dependencies.
- The components use the tokens `success`, `warning`, `primary`, `destructive`, `muted`. If the theme has no `--success`/`--warning` (shadcn default does not), add them to the shared theme with values each app can override; never hard-code colours.
- For each app: copy `templates/app-route/page.tsx` to `apps/<app>/src/app/integration-status/page.tsx` (adjust if the app's routes live elsewhere), set the app id, add `__SCOPE__/integration-status` to the app's dependencies and to `transpilePackages` in `next.config`, and add `INTEGRATION_STATUS_PAGE=` to the app's `.env.example` with a comment ("on" shows /integration-status).
- If the Next.js version has no `connection()` in `next/server`, use `export const dynamic = 'force-dynamic'` instead.
- If the app has auth middleware/proxy, make sure `/integration-status` is reachable when the flag is on (decide with the user whether it should require sign-in).

## 4. Rules in the repo

- Add `templates/claude-md-section.md` to the repo's `CLAUDE.md` (create a short one if missing), filling the placeholders. This keeps the logging rule in the repo for sessions without this skill.
- If the hook defaults do not match the repo (different SDK package name, hooks folder, data folder), write `.claude/integration-status.json` from `templates/hook-config.json`. See `hook-config.md`.

## 5. Verify

- `pnpm status:doc` then `pnpm status:doc --check` (exit 0), `pnpm lint`, `pnpm check-types` (or the repo's equivalents).
- Start one app with `INTEGRATION_STATUS_PAGE=on` and open `/integration-status`; without the flag it must 404.
- Commit as the repo's rules say (for example `feat(integration-status): add the integration status package and page`), asking first if required.
