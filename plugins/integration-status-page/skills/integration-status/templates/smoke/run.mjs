/**
 * `pnpm status:smoke`: runs the checks in this folder with Playwright.
 *
 *   (no flag)          run; write smoke/.last-run.json; record nothing
 *   --record           also write src/data/evidence.ts (commit it with the
 *                      data, in the docs(integration-status) commit)
 *   --if-stale 20h     skip when the last run is newer than that (hours)
 *   --log              send the output to smoke/.last-run.log (for a
 *                      scheduled run with no terminal)
 *
 * Anything else goes to Playwright: a file, `--project probes`, `-g name`,
 * `--ui`, `--headed`.
 *
 * Exit code: Playwright's. A red run means a check contradicts the data
 * (a regression, or an open ask that now passes), not that lint will fail.
 */
import { spawn } from 'node:child_process';
import { closeSync, openSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const packageRoot = resolve(here, '..');
const lastRun = resolve(here, '.last-run.json');

const args = process.argv.slice(2);
function take(flag, hasValue = false) {
  const index = args.indexOf(flag);
  if (index === -1) return undefined;
  const [, value] = args.splice(index, hasValue ? 2 : 1);
  return hasValue ? value : true;
}

const record = take('--record') === true;
const log = take('--log') === true;
const stale = take('--if-stale', true);

if (stale !== undefined) {
  const hours = Number.parseFloat(String(stale));
  if (!Number.isFinite(hours) || hours <= 0) {
    console.error('--if-stale needs a number of hours, for example --if-stale 20h');
    process.exit(2);
  }
  try {
    const age = (Date.now() - statSync(lastRun).mtimeMs) / 3_600_000;
    if (age < hours) {
      console.log(
        `Last smoke run was ${age.toFixed(1)} h ago (under ${hours} h): skipped.`,
      );
      process.exit(0);
    }
  } catch {
    // Never run: go on.
  }
}

let cli;
try {
  cli = createRequire(resolve(packageRoot, 'package.json')).resolve(
    '@playwright/test/cli',
  );
} catch {
  console.error(
    'The smoke layer needs @playwright/test in packages/integration-status. Run `pnpm install`.',
  );
  process.exit(2);
}

const out = log ? openSync(resolve(here, '.last-run.log'), 'w') : 'inherit';
const child = spawn(
  process.execPath,
  [cli, 'test', '--config', resolve(here, 'playwright.config.ts'), ...args],
  {
    cwd: packageRoot,
    stdio: ['ignore', out, out],
    env: {
      ...process.env,
      ...(record ? { INTEGRATION_STATUS_RECORD: '1' } : {}),
    },
  },
);

child.on('exit', (code) => {
  if (typeof out === 'number') closeSync(out);
  if (record) {
    console.log(
      'Next: `pnpm status:doc`. If it lists a status that fell behind, change it in the data, bump UPDATED, and run it again.',
    );
  }
  process.exit(code ?? 1);
});
