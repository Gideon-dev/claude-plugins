# dev-plugins

A Claude Code plugin marketplace.

## Install

**From a terminal** (works everywhere, including when the VS Code chat says `/plugin isn't available in this environment`):

```
claude plugin marketplace add git@github.com:Gideon-dev/claude-plugins.git
claude plugin install integration-status@dev-plugins
```

**Or inside a Claude Code session** that supports the plugin menu (terminal `claude`, desktop app):

```
/plugin marketplace add git@github.com:Gideon-dev/claude-plugins.git
/plugin install integration-status@dev-plugins
```

Then start a new session (in VS Code: Ctrl+Shift+P → "Developer: Reload Window"). Plugins install into `~/.claude`, so the plugin works in VS Code, the desktop app and the terminal alike.

- Private repo: you need collaborator access, and git must reach GitHub with your SSH key. Over HTTPS, use `https://github.com/Gideon-dev/claude-plugins.git` instead.
- Hooks need Node on your PATH.
- Get updates: `claude plugin marketplace update dev-plugins` (or `/plugin marketplace update dev-plugins`).

## integration-status

Tracks every app module and every backend ask in a typed `@scope/integration-status` package, generates `docs/api-integration-status.md` (checked by `pnpm lint`) and serves a flag-gated `/integration-status` page per app. Its Stop hook sends Claude back once when a session committed API wiring without a later `docs(integration-status): log …` commit.

- `plugins/integration-status/skills/integration-status/` is the skill: `SKILL.md` (when and how to log), `references/` (scaffold steps, data model, hook config) and `templates/` (package, UI components, app route, CLAUDE.md section).
- `plugins/integration-status/hooks/` holds the SessionStart + Stop hooks (Node, no dependencies).

For local development on the plugin itself, add the marketplace from your clone instead: `claude plugin marketplace add ~/Dev/claude-plugins`.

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

## Contributing

The installed plugin is a copy in `~/.claude/plugins/cache/`, not your clone, so editing a clone changes nothing until you point Claude Code at it or push and update.

**Try changes locally.** Install from your clone instead of GitHub:

```
git clone git@github.com:Gideon-dev/claude-plugins.git
claude plugin marketplace remove dev-plugins
claude plugin marketplace add ./claude-plugins
claude plugin install integration-status@dev-plugins
```

After each edit run `claude plugin marketplace update dev-plugins` and reload VS Code (or start a new session). Switch back to the GitHub marketplace the same way when you are done.

**Share a change.**

1. Work on a branch and open a pull request; `main` is what everyone installs from.
2. Bump `version` in both `plugins/integration-status/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json` (patch for fixes, minor for new behaviour, major for breaking changes to the data model or hook config), so other installs pick it up cleanly.
3. Use Conventional Commits: `feat(integration-status): …`, `fix(integration-status): …`, `docs: …`.
4. Test the hook against a real repo before merging (see `references/hook-config.md`, "How it decides"); a wrong check in the Stop hook blocks everyone's sessions.
5. After the merge, everyone runs `claude plugin marketplace update dev-plugins`.

If you also keep the personal skill copy in `~/.claude/skills/integration-status/`, re-copy it after pulling, or delete it and use the plugin only.
