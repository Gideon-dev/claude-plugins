/**
 * Writes docs/api-integration-status.md from the data in ../src, formatted
 * with the repo's Prettier config. With `--check` it writes nothing and exits
 * 1 when the doc is out of date (run by `pnpm lint`).
 *
 * Node runs the TypeScript sources directly (type stripping, Node 22.18+).
 * Their relative imports have no extension, as the bundlers expect, so a
 * resolve hook tries `.ts` when the plain specifier is not found.
 */
import { fileURLToPath } from 'node:url';
import { registerHooks } from 'node:module';
import { dirname, resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !/\.[cm]?[jt]s$/.test(specifier)) {
        return nextResolve(`${specifier}.ts`, context);
      }
      throw error;
    }
  },
});

const { renderDoc } = await import('../src/render-doc.ts');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const target = resolve(root, 'docs/api-integration-status.md');

let next = renderDoc();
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
