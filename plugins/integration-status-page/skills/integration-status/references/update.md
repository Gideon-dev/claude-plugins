# Update a repo's plugin files

Setup copies the plugin's files into the repo. A newer plugin doesn't change them by itself: this brings them up to date. Only when the user asks ("update integration status", "update the plugin files"), or offer it once when `stamp.mjs --check` shows the repo was stamped by an older plugin version.

The repo's own files are never touched: `src/data/` (including `apps.ts`), `smoke/sign-in.ts`, the checks, `smoke/.env`, `package.json`, `tsconfig.json` and each app's route. `templates/manifest.json` lists which files are the plugin's.

## Before: a new major version

If the plugin's major version is newer than `integrationStatus.plugin` (or the repo has no `plugin` field), read the upgrade guide for each major step first (`upgrade-v4.md` for 3 → 4). A major version can move lines between the plugin's files and the repo's, which a file-by-file update can't do.

## 1. See the plan

From the repo root:

```
node <skill dir>/scripts/update.mjs
```

It writes nothing in the repo. For each plugin file of the layers the repo has, it fills in the plugin's version for the repo, formats it with the repo's Prettier, and compares:

| State | Meaning | What `--apply` does |
|---|---|---|
| already matches | Same as the plugin's version | Stamps it |
| replace | Unchanged since the stamp, so nobody edited it | Replaces it |
| add | The plugin has it, the repo doesn't | Adds it |
| EDITED | Changed since the stamp | Nothing: merge by hand |
| DIFFERS, never stamped | No stamp, and it differs | Nothing: merge by hand |
| no longer a plugin file | Stamped, but the plugin dropped it | Leaves it, unstamps it |

Show the user the plan before writing anything.

## 2. Merge what was edited

For each file marked EDITED or DIFFERS, the plan prints where the plugin's version was written (a temporary folder). Compare:

```
git diff --no-index <repo file> <plugin's version>
```

Then decide, with the user when it isn't obvious:

- **The repo's change is a fix or improvement any repo would want.** Take it into the plugin's template (a change to the plugin, released with a version bump), then make the repo's file match the plugin's version.
- **The change is specific to this repo.** It doesn't belong in a plugin file. Move it to a file the repo owns (`src/data/apps.ts`, `smoke/sign-in.ts`) if there is a place for it, or into a new repo file the plugin's file can call. If neither works, tell the user the file will stay flagged as edited and why; don't stamp it.
- **The plugin's version is just newer.** Make the repo's file match it.

A merged file has to match the plugin's version exactly (after the repo's formatting) to be stamped. Run the plan again until nothing is left to merge, or only files the user chose to keep.

## 3. Apply

```
node <skill dir>/scripts/update.mjs --apply
```

It writes the replaced and added files (keeping each file's line endings) and the lock. `integrationStatus.plugin` moves to the plugin's version only when nothing is left to merge.

Then run the repo's lint, type check and `pnpm status:doc --check`, and open one app's `/integration-status` with the flag on if the page's components changed. With the smoke layer, `pnpm status:smoke` (without `--record`) shows the checks still run.

## 4. Commit

The files and the lock together, on their own: `chore(integration-status): update the plugin files to <version>`. Name in the body any file left edited, and why. After the commit, `stamp.mjs --check` should show every file `unchanged`. If one shows as edited because the commit hook reformatted it, run the update again and commit the new lock.
