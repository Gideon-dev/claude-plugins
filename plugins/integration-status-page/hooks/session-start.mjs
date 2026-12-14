/**
 * SessionStart: remember where HEAD was, so the Stop hook only looks at
 * commits made in this session. Never fails the session.
 *
 * With the smoke layer installed it also tells Claude, as context:
 *   - what the checks found that the data does not show yet (a regression,
 *     an ask fixed without notice, a claim confirmed), from the recorded
 *     evidence and the last unrecorded run;
 *   - when the developer opted in (`staleAfterHours` in
 *     `.claude/integration-status.local.json`), that the last run is old and
 *     should be repeated in the background.
 * Without the smoke layer it prints nothing, as before.
 */
import {
  gitRoot,
  head,
  lastRunAt,
  loadConfig,
  pruneState,
  readStdin,
  smokeDir,
  smokeNotices,
  writeState,
} from './lib.mjs';

try {
  const input = await readStdin();
  const root = gitRoot(input.cwd ?? process.cwd());
  const cfg = root ? loadConfig(root) : null;
  if (root && cfg && input.session_id) {
    writeState(input.session_id, { root, head: head(root), at: new Date().toISOString() });
  }
  pruneState();

  const smoke = root && cfg ? smokeDir(root, cfg) : null;
  // A fresh session only: resume and compact would repeat it.
  if (smoke && (input.source === undefined || input.source === 'startup')) {
    const lines = [];
    const notices = smokeNotices(root, cfg);
    if (notices.length) {
      lines.push(
        `Integration status: ${notices.length} ${notices.length === 1 ? 'check calls' : 'checks call'} for a change in the data. Tell the user, and offer to update the statuses (integration-status skill, "Verify"):`,
        ...notices.map((line) => `  - ${line}`),
      );
    }
    const hours = Number(cfg.staleAfterHours);
    if (Number.isFinite(hours) && hours > 0) {
      const at = lastRunAt(root, smoke);
      const age = at === null ? null : (Date.now() - at) / 3_600_000;
      if (age === null || age > hours) {
        lines.push(
          `Integration status: the smoke suite ${age === null ? 'has never run here' : `last ran ${Math.round(age)} h ago`}. Run \`pnpm status:smoke --if-stale ${hours}h\` in the background now (it records nothing), and report what it finds when it ends.`,
        );
      }
    }
    if (lines.length) {
      process.stdout.write(
        JSON.stringify({
          hookSpecificOutput: {
            hookEventName: 'SessionStart',
            additionalContext: lines.join('\n'),
          },
        }),
      );
    }
  }
} catch {
  // Never block a session over bookkeeping.
}
process.exit(0);
