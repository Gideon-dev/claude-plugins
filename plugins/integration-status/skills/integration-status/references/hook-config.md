# Hook configuration

The hook ships with the plugin (not with the personal skill). It is on in a repo when `.claude/integration-status.json` exists, or, without that file, when `packages/integration-status/src/data` exists. Set `"enabled": false` to turn it off for a repo.

`.claude/integration-status.json` (every key optional; these are the defaults):

```json
{
  "dataDir": "packages/integration-status/src/data",
  "logCommit": "^docs\\(integration-status\\)",
  "wiringPaths": [
    "^apps/[^/]+/src/hooks/use-[^/]+\\.tsx?$",
    "^apps/[^/]+/src/app/api/"
  ],
  "apiClientImport": "@repo/api-client",
  "appsDir": "apps/",
  "ignorePaths": ["/generated/", "\\.test\\.tsx?$", "\\.spec\\.tsx?$"],
  "smokeDir": null,
  "staleAfterHours": null
}
```

- `wiringPaths`: regexes on repo-relative paths. A commit changing a matching file counts as wiring.
- `apiClientImport`: a commit that **adds** a line containing this string in a JS/TS file under `appsDir` counts as wiring. Set it to the repo's SDK package (`@acme/api-client`).
- `logCommit`: a commit whose subject matches it clears everything committed before it. Any commit touching `dataDir` does too.
- `smokeDir`: the smoke layer's folder. Null means `<package>/smoke`, worked out from `dataDir`. The smoke checks below are on only when that folder has a `helpers.ts`.
- `staleAfterHours`: opt-in, per developer. Put it in **`.claude/integration-status.local.json`** (gitignore it), not in the shared file: `{ "staleAfterHours": 20 }`. When the last smoke run is older, SessionStart asks Claude to run the suite in the background. The local file overrides the shared one key by key and never switches the hooks on by itself.

## How it decides

1. SessionStart stores HEAD for the session (in the OS temp folder). Resume and compact keep the first baseline.
2. On Stop it walks the commits since that baseline, oldest first. Wiring commits are queued; a log commit clears the queue.
3. If the queue is not empty it blocks with the list. If Claude was already sent back once (`stop_hook_active`), it lets the stop through, so Claude can explain why nothing needed logging.
4. Any error, no git, no baseline or no config: it lets the stop through.

Only commits count. Uncommitted wiring is not checked, and commits made by people outside a Claude session are not seen.

## With the smoke layer

- **Stop** also blocks once when a wiring commit was made in the session and no commit touched `smokeDir` (no check added or changed), and when `smoke/.last-run.json` was written during the session and its result calls for a status change that is not in the data. The same single escape applies.
- **SessionStart**, on a fresh session only (not resume or compact), gives Claude as context what the recorded evidence and the last unrecorded run found, and the staleness note if opted in. It asks the repo's own `scripts/write-doc.mjs --notices` for the list, with an 8-second limit; if that fails (old Node, a data problem) it says nothing.
- A schema-1 repo has no smoke folder, so both behave exactly as in v1.
