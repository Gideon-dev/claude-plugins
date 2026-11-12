/**
 * Shared helpers for the integration-status hooks. Every failure is swallowed
 * by the callers: a broken hook must never stop Claude from working.
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const DEFAULT_CONFIG = {
  /** Where the module and ask data lives; a commit touching it counts as a log. */
  dataDir: 'packages/integration-status/src/data',
  /** A commit whose subject matches this logs everything committed before it. */
  logCommit: '^docs\\(integration-status\\)',
  /** Changed paths (regex, repo-relative, forward slashes) that count as wiring. */
  wiringPaths: [
    '^apps/[^/]+/src/hooks/use-[^/]+\\.tsx?$',
    '^apps/[^/]+/src/app/api/',
  ],
  /** An added line importing this, in a file under appsDir, counts as wiring. */
  apiClientImport: '@repo/api-client',
  appsDir: 'apps/',
  /** Changed paths (regex) never counted as wiring (generated SDK, tests). */
  ignorePaths: ['/generated/', '\\.test\\.tsx?$', '\\.spec\\.tsx?$'],
};

export async function readStdin() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

export function git(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 32 * 1024 * 1024,
  }).trim();
}

export function gitRoot(cwd) {
  try {
    return git(cwd, ['rev-parse', '--show-toplevel']);
  } catch {
    return null;
  }
}

export function head(root) {
  try {
    return git(root, ['rev-parse', 'HEAD']);
  } catch {
    return null; // No commits yet.
  }
}

/**
 * The repo's config, or null when the repo does not use integration status.
 * `.claude/integration-status.json` overrides the defaults; without it the
 * hook is on only when the default data folder exists.
 */
export function loadConfig(root) {
  const file = join(root, '.claude', 'integration-status.json');
  if (existsSync(file)) {
    const own = JSON.parse(readFileSync(file, 'utf8'));
    if (own.enabled === false) return null;
    return { ...DEFAULT_CONFIG, ...own };
  }
  return existsSync(join(root, DEFAULT_CONFIG.dataDir)) ? DEFAULT_CONFIG : null;
}

const STATE_DIR = join(tmpdir(), 'claude-integration-status');

function stateFile(sessionId) {
  return join(STATE_DIR, `${String(sessionId).replace(/[^\w.-]/g, '_')}.json`);
}

export function readState(sessionId) {
  try {
    return JSON.parse(readFileSync(stateFile(sessionId), 'utf8'));
  } catch {
    return null;
  }
}

export function writeState(sessionId, state) {
  mkdirSync(STATE_DIR, { recursive: true });
  const file = stateFile(sessionId);
  // Keep the first baseline: resume and compact fire SessionStart again.
  if (existsSync(file)) return;
  writeFileSync(file, JSON.stringify(state));
}

/** Drops baselines older than a week. */
export function pruneState() {
  try {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const name of readdirSync(STATE_DIR)) {
      const file = join(STATE_DIR, name);
      if (statSync(file).mtimeMs < cutoff) unlinkSync(file);
    }
  } catch {
    // Nothing to prune.
  }
}
