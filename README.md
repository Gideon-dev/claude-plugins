# dev-plugins

A local Claude Code plugin marketplace.

## integration-status

Tracks every app module and every backend ask in a typed `@scope/integration-status` package, generates `docs/api-integration-status.md` (checked by `pnpm lint`) and serves a flag-gated `/integration-status` page per app. Its Stop hook sends Claude back once when a session committed API wiring without a later `docs(integration-status): log …` commit.

- `plugins/integration-status/skills/integration-status/` is the skill: `SKILL.md` (when and how to log), `references/` (scaffold steps, data model, hook config) and `templates/` (package, UI components, app route, CLAUDE.md section).
- `plugins/integration-status/hooks/` holds the SessionStart + Stop hooks (Node, no dependencies).

### Install

In any Claude Code session (VS Code chat, desktop app or terminal):

```
/plugin marketplace add <path-or-git-url-of-this-folder>
/plugin install integration-status@dev-plugins
```

For example `/plugin marketplace add ~/Dev/claude-plugins` for a local clone, or `/plugin marketplace add <owner>/<repo>` for a GitHub repo.

Then restart the session. To pick up later edits: `/plugin marketplace update dev-plugins`.

To use it from Claude Code on the web or share it with a team, push this folder to a git repo and add the marketplace by its URL instead.

### Hook defaults: check your repo layout

The Stop hook's defaults expect:

- `apps/*/src/hooks/use-*.ts` (data hooks)
- `apps/*/src/app/api/` (BFF routes)
- `@repo/api-client` (the SDK package apps import)

If your repo is laid out differently, add a `.claude/integration-status.json` at the repo root with your paths, as [`references/hook-config.md`](plugins/integration-status/skills/integration-status/references/hook-config.md) explains. Without it the hook will not recognise your wiring commits.

### The personal skill

A copy of the skill lives at `~/.claude/skills/integration-status/` (no hook). When the plugin is installed too, both show up; the plugin's is `integration-status:integration-status`. After editing the skill here, copy it over again:

```
cp -r plugins/integration-status/skills/integration-status ~/.claude/skills/
```

### Use

- New monorepo: "set up integration status".
- Existing repo: just wire screens; the skill loads on API work and the hook catches missed logs.
- Per-repo hook paths: `.claude/integration-status.json` (see `references/hook-config.md`).
