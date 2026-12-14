# Upgrade a repo from v1 to v2

Only when the user asks. The plugin copied code into the repo, so the repo's files are its own and may have drifted from the v1 template (some already have a `claimed` ask status or a "partly connected" module status). **Merge each change into the repo's files; never copy a template over one.** Read the repo's file first, then the v2 template (`../templates/`), and carry over what is listed.

Four stages. Each is one commit, leaves `pnpm lint` and the type check green, and can be reverted on its own. Stop after any stage if the user wants. Stages 3 and 4 are opt-in: ask.

A repo is at schema 1 when the package's `package.json` has no `integrationStatus` field.

## Stage 1: core (no new dependency)

In `packages/integration-status`:

| File | Change |
|---|---|
| `package.json` | Add `"integrationStatus": { "schema": 2, "layers": ["core"] }` and the export `"./evidence": "./src/evidence.ts"` |
| `src/types.ts` | Add `partial` to `MODULE_STATUSES` (after `connected`) if missing. Add `WAITING_ON`, `PendingItem`, `Module.pending`. Add `ASK_STATUSES` with `claimed`; `Ask.claimed`, `Ask.answer`. Add the evidence types (`Strength` … `RunChange`), `ReportModule`, and the new `AppReport` / `ReportAsk` fields. `APP_IDS` now comes from `src/data/apps.ts` (below). Keep any field the repo added (for example `refs`) |
| `src/data/apps.ts` | New, the repo's own: `APP_IDS`, `APP_NAMES`, `APPS` and `UPDATED`, moved out of `types.ts`, `labels.ts` and `report.ts` (the template's `apps.ts` shows the shape). The other files import them from here |
| `src/labels.ts` | Replace the label maps with the `*_INFO` records (`label`, `meaning`, `owner`, `next`), `explain`, `KEY_GROUPS`. `APP_NAMES` is re-exported from `src/data/apps.ts`. Keep any wording the repo changed. `STATUS_LABELS`, `STATUS_DESCRIPTIONS`, `KIND_LABELS` and `PRIORITY_LABELS` stay exported, now derived |
| `src/evidence.ts` | New, from the template |
| `src/data/evidence.ts` | New, from the template (empty) |
| `src/report.ts` | Take the template's functions (`problems`, `validate`, `waitingOnModule`, `waitingOnAsk`, `toCheckReport`, `allChecks`, `changesSince`, `getAppReport`, `countStatuses` with `partial`). `APPS` and `UPDATED` are re-exported from `src/data/apps.ts` |
| `src/render-doc.ts` | From the template (Waiting on column, claimed asks, Key section) |
| `scripts/load-ts.mjs` | New. `scripts/write-doc.mjs` from the template (`--problems`, `--notices`) |

If the repo already had its own names for these (for example `partly-connected`), keep the template's names and rename the repo's data to match, in this commit.

**The lag rules.** Before enforcing, run `pnpm status:doc --problems`. It lists every status that has fallen behind (a `partial` module nothing holds back, a `blocked` module with no open ask, a fixed ask with no date…). These are real: go through the list with the user and correct the data (promote, add the `pending` item that explains it, or link the ask). Do not silence a rule. When the list is empty, run `pnpm status:doc`.

Every new field is optional, so most data needs no change. Two drifts do: a module `todo` list becomes `pending` items (`owner: 'frontend'` for code to write, `'check'` for something to confirm), and a claimed ask that keeps its date in `fixed` moves it to `claimed`. `#module-<id>` and `#ask-<id>` anchors do not change.

**The report changes shape, and a repo's own page may read it.** `getAppReport` now returns open and claimed asks together in `asks` (there is no separate `claimed` list), adds `modules`, `problems` and the smoke fields, and a module has `pending` instead of `todo`. If the repo's UI is not the template's, run the type check across every package that imports the report and fix the readers in this commit: split `asks` by `status` where the page tabs them apart (memoise it if an effect depends on it), and show `pending` items where it showed `todo`. Stage 2 then brings the page up to the template.

Update the repo's `CLAUDE.md` section from `templates/claude-md-section.md`.

Verify: `pnpm status:doc --check` exits 0, `pnpm lint`, the type check. The doc changes shape once, here.

Commit: `feat(integration-status): upgrade the data model to v2`.

## Stage 2: the page

- Copy the new components into the UI package: `integration-status-evidence`, `-module-detail`, `-module-grid`, `-view-switch`, `-check-list`, `-key`. Merge the template into the repo's `-page`, `-ask-card`, `-module-list`, `-badges` (keep any styling the repo changed). Fill `__UI_IMPORT__` and `__PRIMITIVES_IMPORT__` for the repo's layout (see the placeholders in [scaffold.md](scaffold.md)) rather than editing imports by hand.
- From version 4 the page components are plugin files, and an update replaces them. A repo that built its own page and will move to version 4 does better to take the template's components whole now, put them where the import placeholders say, and remove its own once the apps use them; what it customised becomes a change to the plugin's template.
- Each app's `integration-status/page.tsx`: pass `today` and the last run, as the template does. Keep the repo's own gate if it differs.
- The page colours statuses with the theme tokens `success` (connected, partly connected) and `warning` (blocked), beside the stock shadcn `primary`, `destructive` and `muted`. Many shadcn themes have no `success` or `warning`: then Tailwind generates nothing for them and every status renders black and white, with no error. Check the UI package's CSS and, if they are missing, add `--success` and `--warning` to `:root` and `.dark` and map them (`--color-success: var(--success);` and the same for warning) in `@theme inline`. A neutral theme's `primary` is near black, so "Ready to wire" stays dark there; that is expected.
- Add `"page"` to `layers`.

Verify: types, lint, and the page in one app with the flag on: list and grid, the status tabs, the "waiting on" filter, `?view=grid&status=blocked`, the key panel, a `#module-<id>` link; a 404 with the flag off.

Commit: `feat(integration-status): add the grid view, the label key and waiting-on filters`.

## Stage 3: the smoke layer (opt-in)

Follow step 6 of [scaffold.md](scaffold.md). Add `"smoke"` to `layers`. Then write the first checks with the user: a probe for one open ask and a smoke for one connected module, run `pnpm status:smoke`, read the result together, and only then `--record`.

Commit: `feat(integration-status): add the smoke layer`, then the first evidence in a `docs(integration-status): …` commit.

## Stage 4: the nightly run (opt-in, per machine)

Nothing is committed. If the user wants it on their machine: `pnpm status:schedule`. See [smoke.md](smoke.md).

## Rolling back

Revert the stage's commit. Stage 3 also leaves gitignored files in `smoke/` (`.env`, `.auth/`, `.last-run.*`, `.results/`); delete the folder. Remove a registered task first: `pnpm status:schedule --remove`.
