# Stop hook configuration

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
  "ignorePaths": ["/generated/", "\\.test\\.tsx?$", "\\.spec\\.tsx?$"]
}
```

- `wiringPaths`: regexes on repo-relative paths. A commit changing a matching file counts as wiring.
- `apiClientImport`: a commit that **adds** a line containing this string in a JS/TS file under `appsDir` counts as wiring. Set it to the repo's SDK package (`@acme/api-client`).
- `logCommit`: a commit whose subject matches it clears everything committed before it. Any commit touching `dataDir` does too.

## How it decides

1. SessionStart stores HEAD for the session (in the OS temp folder). Resume and compact keep the first baseline.
2. On Stop it walks the commits since that baseline, oldest first. Wiring commits are queued; a log commit clears the queue.
3. If the queue is not empty it blocks with the list. If Claude was already sent back once (`stop_hook_active`), it lets the stop through, so Claude can explain why nothing needed logging.
4. Any error, no git, no baseline or no config: it lets the stop through.

Only commits count. Uncommitted wiring is not checked, and commits made by people outside a Claude session are not seen.
