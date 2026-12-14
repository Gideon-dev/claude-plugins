#!/usr/bin/env node
/**
 * Brings a repo's copies of the plugin's files up to this plugin version.
 *
 *   node <skill>/scripts/update.mjs [--repo <dir>] [--package <path>] [--ui <path>]
 *        [--ui-import <specifier>] [--primitives-import <specifier>]
 *   node <skill>/scripts/update.mjs --apply
 *
 * Without --apply it writes nothing and prints the plan. For each plugin
 * file of the layers the repo has (integrationStatus.layers), the plugin's
 * version is filled in for the repo (__SCOPE__ and the import prefixes) and formatted with the
 * repo's own Prettier, then:
 *
 *   same        the repo's file already matches: nothing to write
 *   replace     the repo's file is as stamped, so nobody edited it: replaced
 *   add         the plugin has a file the repo lacks: added
 *   edited      the repo's file changed since the stamp: never overwritten
 *   unstamped   no stamp for it, and it differs: never overwritten
 *   dropped     stamped, but no longer a plugin file: left in place, unstamped
 *
 * For each edited or unstamped file, the plugin's version is written to a
 * temporary folder (printed) so the two can be compared and merged by
 * hand. Once a merged file matches the plugin's version, run the update
 * again: it shows as `same` and gets stamped. A change the repo needs in a
 * plugin file belongs in the plugin's template, not in the repo's copy.
 *
 * --apply writes the replaced and added files, keeping each file's line
 * endings, and updates the lock. integrationStatus.plugin moves to this
 * version only when no file is left edited or unstamped.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import {
  fingerprint,
  importsFrom,
  installedEntries,
  lockedImports,
  loadManifest,
  parseArgs,
  pluginVersion,
  readLock,
  readPackageJson,
  render,
  repoFormatter,
  rootsFrom,
  scopeOf,
  stampVersion,
  targetOf,
  writeLock,
} from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
const repo = resolve(typeof args.repo === 'string' ? args.repo : '.');
const apply = Boolean(args.apply);

const WORDS = {
  same: 'already matches',
  replace: 'replace (not edited since the stamp)',
  add: 'add (new in the plugin, or missing)',
  edited: 'EDITED since the stamp: merge by hand',
  unstamped: 'DIFFERS and was never stamped: merge by hand',
  dropped: 'no longer a plugin file: left in place, unstamped',
};

try {
  const manifest = loadManifest();
  const roots = rootsFrom(args, repo);
  const pkg = readPackageJson(repo, roots);
  const layers = pkg.integrationStatus.layers ?? ['core'];
  const scope = scopeOf(pkg);
  const lock = readLock(repo, roots);
  const imports = importsFrom(args, lock, scope);
  const stamps = lock?.files ?? {};
  const version = pluginVersion();
  const formatter = await repoFormatter(repo);
  const compareDir = join(tmpdir(), 'integration-status-update');
  // Only this run's copies: an old one could be merged by mistake.
  rmSync(compareDir, { recursive: true, force: true });

  const rows = [];
  for (const entry of installedEntries(manifest, layers)) {
    const target = targetOf(entry, roots);
    const path = join(repo, target);
    const next = await formatter.format(render(entry, scope, imports), target);
    const current = existsSync(path) ? readFileSync(path, 'utf8') : null;
    const now = current === null ? null : fingerprint(current);
    const stamped = stamps[target];
    let state;
    if (current === null) state = 'add';
    else if (now === fingerprint(next)) state = 'same';
    else if (stamped !== undefined && now === stamped) state = 'replace';
    else state = stamped === undefined ? 'unstamped' : 'edited';
    rows.push({ target, path, next, current, state, stamped });
  }
  const live = new Set(rows.map((row) => row.target));
  const dropped = Object.keys(stamps).filter((target) => !live.has(target));

  const byState = (state) => rows.filter((row) => row.state === state);
  const toMerge = [...byState('edited'), ...byState('unstamped')];

  for (const row of toMerge) {
    const copy = join(compareDir, row.target);
    mkdirSync(dirname(copy), { recursive: true });
    writeFileSync(copy, row.next);
    row.copy = copy;
  }

  console.log(
    `Plugin ${version}; the repo was stamped by ${pkg.integrationStatus.plugin ?? 'nothing yet'}. Layers: ${layers.join(', ')}. Scope: ${scope}. Imports: ${imports.ui}, primitives ${imports.primitives}. Formatter: ${formatter.name ?? 'none found'}.`,
  );
  for (const state of ['replace', 'add', 'edited', 'unstamped']) {
    for (const row of byState(state)) {
      console.log(`  ${WORDS[state]}: ${row.target}`);
      if (row.copy) console.log(`      plugin's version: ${row.copy}`);
    }
  }
  for (const target of dropped) console.log(`  ${WORDS.dropped}: ${target}`);
  console.log(`  ${byState('same').length} files already match.`);
  if (formatter.failures.length) {
    console.log(
      'Prettier could not format these, so they were compared unformatted (a difference may be formatting only):',
    );
    for (const failure of formatter.failures) console.log(`  ${failure}`);
  }

  if (!apply) {
    console.log(
      byState('replace').length + byState('add').length
        ? 'Nothing written. Run again with --apply to write the replaced and added files and update the lock.'
        : 'Nothing written.',
    );
    if (toMerge.length) {
      console.log(
        'Merge each file marked by hand: compare it with the plugin\'s version (git diff --no-index <repo file> <plugin\'s version>), then run the update again.',
      );
    }
    process.exit(0);
  }

  for (const row of [...byState('replace'), ...byState('add')]) {
    const crlf = row.current?.includes('\r\n') ?? false;
    mkdirSync(dirname(row.path), { recursive: true });
    writeFileSync(row.path, crlf ? row.next.replace(/\n/g, '\r\n') : row.next);
  }

  const files = {};
  for (const row of rows) {
    if (['same', 'replace', 'add'].includes(row.state)) {
      files[row.target] = fingerprint(row.next);
    } else if (row.stamped !== undefined) {
      // Still edited: keep the old stamp, so it stays flagged until merged.
      files[row.target] = row.stamped;
    }
  }
  writeLock(repo, roots, files, lockedImports(imports, scope));

  if (toMerge.length) {
    console.log(
      `Wrote ${byState('replace').length + byState('add').length} files and the lock. ${toMerge.length} still to merge by hand; integrationStatus.plugin stays at ${pkg.integrationStatus.plugin ?? 'unset'} until they match.`,
    );
  } else {
    stampVersion(repo, roots, version);
    console.log(
      `Wrote ${byState('replace').length + byState('add').length} files and the lock; integrationStatus.plugin is now ${version}.`,
    );
  }
  console.log(
    'Next: the repo\'s lint, type check and `pnpm status:doc --check`, then commit the files and the lock together.',
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
