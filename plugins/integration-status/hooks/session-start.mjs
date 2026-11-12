/**
 * SessionStart: remember where HEAD was, so the Stop hook only looks at
 * commits made in this session. Silent, and never fails the session.
 */
import { gitRoot, head, loadConfig, pruneState, readStdin, writeState } from './lib.mjs';

try {
  const input = await readStdin();
  const root = gitRoot(input.cwd ?? process.cwd());
  if (root && input.session_id && loadConfig(root)) {
    writeState(input.session_id, { root, head: head(root), at: new Date().toISOString() });
  }
  pruneState();
} catch {
  // Never block a session over bookkeeping.
}
process.exit(0);
