/**
 * Writes docs/api-integration-status.md from the data in ../src, formatted
 * with the repo's Prettier config.
 *
 *   (no flag)    write the doc
 *   --check      write nothing; exit 1 when the doc is out of date or the
 *                data has a problem (run by `pnpm lint`)
 *   --problems   list what is wrong with the data and exit 0 (used while
 *                upgrading, before the rules are enforced)
 *   --notices    print only what the checks found, one line each, exit 0
 *                (read by the Claude Code hooks)
 *
 * In every mode it also prints, as a warning that never changes the exit
 * code, what the last smoke run found that is not recorded yet
 * (smoke/.last-run.json, when the smoke layer is installed).
 */
import './load-ts.mjs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const target = resolve(root, 'docs/api-integration-status.md');

const { problems, changesSince, allChecks } = await import('../src/report.ts');
const { parseRun, isActionable } = await import('../src/evidence.ts');
const { VERDICT_INFO } = await import('../src/labels.ts');

/**
 * What the checks say someone should act on now, one line each: a break, a
 * fix that arrived unannounced, or a status to update. A result that is as
 * expected, or a fix that is not on the test backend yet, needs nothing
 * from anyone here and is left out.
 */
function notices() {
  let changes = [];
  try {
    const raw = JSON.parse(
      readFileSync(resolve(here, '../smoke/.last-run.json'), 'utf8'),
    );
    changes = changesSince(parseRun(raw));
  } catch {
    // No smoke layer, or no run yet.
  }
  // A newer run of the same check replaces what the record says about it.
  const newer = new Set(changes.map((change) => change.id));
  const lines = [];
  for (const check of allChecks()) {
    if (isActionable(check.verdict) && !newer.has(check.id)) {
      lines.push(
        `recorded ${check.date}: ${check.title}. ${VERDICT_INFO[check.verdict].label}: ${VERDICT_INFO[check.verdict].next}.`,
      );
    }
  }
  for (const change of changes) {
    if (!isActionable(change.verdict)) continue;
    lines.push(`last run ${change.date}: ${change.title}. ${change.summary}`);
  }
  return lines;
}

function warnAboutRuns() {
  const lines = notices();
  if (lines.length) {
    console.warn(
      `\nIntegration status: ${lines.length} ${lines.length === 1 ? 'check calls' : 'checks call'} for a change in the data (warning only):`,
    );
    for (const line of lines) console.warn(`  - ${line}`);
    console.warn(
      '  Update the statuses, then `pnpm status:smoke --record` and `pnpm status:doc`.\n',
    );
  }
}

if (process.argv.includes('--notices')) {
  for (const line of notices()) console.log(line);
  process.exit(0);
}

if (process.argv.includes('--problems')) {
  const found = problems();
  console.log(
    found.length
      ? `${found.length} ${found.length === 1 ? 'problem' : 'problems'} in the integration status data:\n${found.map((line) => `  - ${line}`).join('\n')}`
      : 'No problems in the integration status data.',
  );
  process.exit(0);
}

const { renderDoc } = await import('../src/render-doc.ts');

let next;
try {
  next = renderDoc();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
try {
  const prettier = await import('prettier');
  const options = (await prettier.resolveConfig(target)) ?? {};
  next = await prettier.format(next, { ...options, filepath: target });
} catch {
  // No Prettier in the repo: the doc stays unformatted but still checked.
}

if (process.argv.includes('--check')) {
  let current = '';
  try {
    current = readFileSync(target, 'utf8').replaceAll('\r\n', '\n');
  } catch {
    // A missing doc is out of date too.
  }
  if (current !== next) {
    console.error(
      'docs/api-integration-status.md is out of date. Run `pnpm status:doc` and commit it.',
    );
    process.exit(1);
  }
} else {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, next);
}
warnAboutRuns();
