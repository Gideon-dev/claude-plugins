/**
 * Stop: block once when a commit made in this session wired the API and no
 * later commit logged it (a `docs(integration-status): log …` commit, or any
 * commit touching the data folder).
 *
 * Block mode with one escape: when Claude was already sent back by this hook
 * (`stop_hook_active`), it is let through, so it can either log or explain
 * why nothing needed logging (a refactor with no status change).
 *
 * Any error lets Claude stop: a broken hook must never trap a session.
 * IS_HOOK_HEAD overrides HEAD, for testing against past commits.
 */
import { git, gitRoot, head, loadConfig, readState, readStdin } from './lib.mjs';

const MAX_COMMITS = 100;

function changedFiles(root, sha) {
  const out = git(root, ['diff-tree', '--no-commit-id', '--name-only', '-r', '--root', sha]);
  return out ? out.split('\n').map((file) => file.replaceAll('\\', '/')) : [];
}

function addsImport(root, sha, files, needle) {
  if (!needle || files.length === 0) return false;
  const diff = git(root, ['show', '--format=', '--unified=0', sha, '--', ...files]);
  return diff
    .split('\n')
    .some((line) => line.startsWith('+') && !line.startsWith('+++') && line.includes(needle));
}

function isWiring(root, sha, files, cfg) {
  const ignore = cfg.ignorePaths.map((pattern) => new RegExp(pattern));
  const relevant = files.filter((file) => !ignore.some((re) => re.test(file)));
  const paths = cfg.wiringPaths.map((pattern) => new RegExp(pattern));
  if (relevant.some((file) => paths.some((re) => re.test(file)))) return true;
  const appFiles = relevant.filter(
    (file) => file.startsWith(cfg.appsDir) && /\.(m?[jt]sx?)$/.test(file),
  );
  return addsImport(root, sha, appFiles, cfg.apiClientImport);
}

function check(input) {
  if (input.stop_hook_active) return null;
  const root = gitRoot(input.cwd ?? process.cwd());
  if (!root) return null;
  const cfg = loadConfig(root);
  if (!cfg) return null;
  const state = readState(input.session_id);
  if (!state || state.root !== root) return null; // No baseline for this repo.

  const tip = process.env.IS_HOOK_HEAD || head(root);
  if (!tip || tip === state.head) return null;
  const range = state.head ? `${state.head}..${tip}` : tip;
  const shas = git(root, ['rev-list', '--reverse', '--no-merges', range])
    .split('\n')
    .filter(Boolean)
    .slice(-MAX_COMMITS);

  const logRe = new RegExp(cfg.logCommit);
  const dataDir = cfg.dataDir.replace(/\/?$/, '/');
  let pending = [];
  for (const sha of shas) {
    const subject = git(root, ['log', '-1', '--format=%s', sha]);
    const files = changedFiles(root, sha);
    if (logRe.test(subject) || files.some((file) => file.startsWith(dataDir))) {
      pending = [];
    } else if (isWiring(root, sha, files, cfg)) {
      pending.push(`${sha.slice(0, 7)} ${subject}`);
    }
  }
  if (pending.length === 0) return null;

  return [
    'Integration status was not logged for API wiring committed in this session:',
    ...pending.map((line) => `  - ${line}`),
    '',
    `Update the modules and asks in ${cfg.dataDir} (module status, endpoints, note; new or fixed asks with where/what/why and dates; bump UPDATED in report.ts), run the status doc script (\`pnpm status:doc\`), then commit them as a separate \`docs(integration-status): log …\` commit.`,
    'Follow the integration-status skill. If the user has said not to commit without asking, ask them first.',
    'If nothing needed logging (no change in module status, endpoints or asks), say so in one line and stop.',
  ].join('\n');
}

try {
  const reason = check(await readStdin());
  if (reason) process.stdout.write(JSON.stringify({ decision: 'block', reason }));
} catch {
  // Fail open.
}
process.exit(0);
