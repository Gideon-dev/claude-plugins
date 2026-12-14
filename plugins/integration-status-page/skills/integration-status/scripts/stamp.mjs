#!/usr/bin/env node
/**
 * Stamps a repo with the plugin version and a lock of the plugin's files.
 *
 *   node <skill>/scripts/stamp.mjs [--repo <dir>] [--package <path>] [--ui <path>]
 *        [--ui-import <specifier>] [--primitives-import <specifier>]
 *   node <skill>/scripts/stamp.mjs --check
 *
 * Writes <package>/integration-status.lock.json (each plugin file the repo
 * holds, with a fingerprint of its content now) and sets
 * integrationStatus.plugin in <package>/package.json to this plugin's
 * version. Run it after setup, after adding a layer, and after an update.
 * Only stamp files that match the plugin's templates (apart from the
 * placeholders): a stamped file is one an update may replace.
 *
 * --check writes nothing: it lists each plugin file as unchanged since the
 * stamp, edited, missing or not stamped, and says which version stamped it.
 *
 * --package defaults to packages/integration-status, --ui (where the page
 * components live) to packages/ui/src/components; once stamped, the lock
 * remembers both. --ui-import (how the page components import each other)
 * and --primitives-import (where button, input, tabs… are imported from)
 * both default to <scope>/ui/components; the lock keeps them when set.
 */
import { resolve } from 'node:path';

import {
  fingerprintFile,
  importsFrom,
  installedEntries,
  lockedImports,
  loadManifest,
  parseArgs,
  pluginVersion,
  readLock,
  readPackageJson,
  rootsFrom,
  scopeOf,
  stampVersion,
  targetOf,
  writeLock,
} from './lib.mjs';

const args = parseArgs(process.argv.slice(2));
const repo = resolve(typeof args.repo === 'string' ? args.repo : '.');

try {
  const manifest = loadManifest();
  const roots = rootsFrom(args, repo);
  const pkg = readPackageJson(repo, roots);
  const layers = pkg.integrationStatus.layers ?? ['core'];
  const entries = installedEntries(manifest, layers);
  const lock = readLock(repo, roots);
  const version = pluginVersion();

  const rows = entries.map((entry) => {
    const target = targetOf(entry, roots);
    const now = fingerprintFile(resolve(repo, target));
    const stamped = lock?.files?.[target];
    let state;
    if (now === null) state = 'missing';
    else if (stamped === undefined) state = 'not stamped';
    else state = now === stamped ? 'unchanged' : 'edited';
    return { target, now, state };
  });

  const missing = rows.filter((row) => row.state === 'missing');

  if (args.check) {
    const stampedWith = pkg.integrationStatus.plugin;
    console.log(
      stampedWith
        ? `Stamped by plugin ${stampedWith}; this plugin is ${version}.`
        : `Not stamped yet; this plugin is ${version}.`,
    );
    console.log(`Layers: ${layers.join(', ')}.`);
    for (const row of rows) console.log(`  ${row.state.padEnd(11)} ${row.target}`);
    process.exit(0);
  }

  const files = Object.fromEntries(
    rows.filter((row) => row.now !== null).map((row) => [row.target, row.now]),
  );
  const scope = scopeOf(pkg);
  writeLock(repo, roots, files, lockedImports(importsFrom(args, lock, scope), scope));
  stampVersion(repo, roots, version);
  console.log(
    `Stamped ${Object.keys(files).length} plugin files with plugin ${version} (layers: ${layers.join(', ')}).`,
  );
  if (missing.length) {
    console.log(
      'Not in the repo, so not stamped (the next update adds them):',
    );
    for (const row of missing) console.log(`  ${row.target}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
