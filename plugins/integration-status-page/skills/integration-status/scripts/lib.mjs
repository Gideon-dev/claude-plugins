/**
 * Shared by stamp.mjs and update.mjs: the template manifest, the repo's
 * lock and version stamp, and file fingerprints. Node 18+, no dependencies.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SKILL_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const TEMPLATES = join(SKILL_DIR, 'templates');
const PLUGIN_JSON = resolve(SKILL_DIR, '../../.claude-plugin/plugin.json');

export const LOCK_NAME = 'integration-status.lock.json';
export const DEFAULT_ROOTS = {
  package: 'packages/integration-status',
  ui: 'packages/ui/src/components',
};

/** The installed plugin's version, from its plugin.json. */
export function pluginVersion() {
  return JSON.parse(readFileSync(PLUGIN_JSON, 'utf8')).version;
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
  });
}

/**
 * templates/manifest.json, checked: every template file must be in exactly
 * one list, so a new template can't ship without saying whose it is.
 */
export function loadManifest() {
  const manifest = JSON.parse(
    readFileSync(join(TEMPLATES, 'manifest.json'), 'utf8'),
  );
  const listed = [
    ...manifest.plugin.map((entry) => entry.template),
    ...manifest.repo,
  ];
  const onDisk = walk(TEMPLATES)
    .map((path) => relative(TEMPLATES, path).split(sep).join('/'))
    .filter((path) => path !== 'manifest.json');
  const unlisted = onDisk.filter((path) => !listed.includes(path));
  const twice = listed.filter((path, i) => listed.indexOf(path) !== i);
  const gone = listed.filter((path) => !onDisk.includes(path));
  if (unlisted.length || twice.length || gone.length) {
    throw new Error(
      [
        'templates/manifest.json is out of step with templates/:',
        ...unlisted.map((p) => `  not listed: ${p}`),
        ...twice.map((p) => `  listed twice: ${p}`),
        ...gone.map((p) => `  listed but missing: ${p}`),
      ].join('\n'),
    );
  }
  return manifest;
}

/**
 * A file's fingerprint: sha256 of its text with line endings made LF, so a
 * Windows checkout and a Linux one agree.
 */
export function fingerprint(text) {
  return createHash('sha256')
    .update(text.replace(/\r\n/g, '\n'))
    .digest('hex')
    .slice(0, 16);
}

export function fingerprintFile(path) {
  return existsSync(path) ? fingerprint(readFileSync(path, 'utf8')) : null;
}

/** Repo-relative, with forward slashes: the form the lock stores. */
export function targetOf(entry, roots) {
  return `${roots[entry.root]}/${entry.path}`;
}

export function packageJsonPath(repo, roots) {
  return join(repo, roots.package, 'package.json');
}

export function readPackageJson(repo, roots) {
  const path = packageJsonPath(repo, roots);
  if (!existsSync(path)) {
    throw new Error(
      `No ${roots.package}/package.json. Pass --package if the integration-status package lives elsewhere.`,
    );
  }
  const json = JSON.parse(readFileSync(path, 'utf8'));
  if (!json.integrationStatus) {
    throw new Error(
      `${roots.package}/package.json has no "integrationStatus" field: the repo is on schema 1. Upgrade it first (references/upgrade-v2.md).`,
    );
  }
  return json;
}

export function lockPath(repo, roots) {
  return join(repo, roots.package, LOCK_NAME);
}

export function readLock(repo, roots) {
  const path = lockPath(repo, roots);
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null;
}

export function writeLock(repo, roots, files, imports) {
  const sorted = Object.fromEntries(
    Object.entries(files).sort(([a], [b]) => a.localeCompare(b)),
  );
  const lock = {
    $comment:
      'Written by the integration-status-page plugin. Each plugin file the repo holds, with a fingerprint of its content when the plugin last stamped it. An update replaces a file only while its fingerprint still matches. Do not edit by hand.',
    roots,
    ...(imports ? { imports } : {}),
    files: sorted,
  };
  writeFileSync(lockPath(repo, roots), `${JSON.stringify(lock, null, 2)}\n`);
}

/**
 * Sets integrationStatus.plugin in the package's package.json by editing
 * the text, so the rest of the file keeps its formatting.
 */
export function stampVersion(repo, roots, version) {
  const path = packageJsonPath(repo, roots);
  const text = readFileSync(path, 'utf8');
  const field = /("integrationStatus"\s*:\s*\{)([^{}]*?)(\})/;
  const match = field.exec(text);
  if (!match) throw new Error(`Can't find "integrationStatus" in ${path}`);
  const [, open, body, close] = match;
  let next;
  if (/"plugin"\s*:/.test(body)) {
    next = body.replace(/("plugin"\s*:\s*)"[^"]*"/, `$1"${version}"`);
  } else {
    // Insert it first, on its own line if the object spans lines.
    const line = /^(\r?\n)([ \t]*)/.exec(body);
    next = line
      ? `${line[1]}${line[2]}"plugin": "${version}",${body}`
      : ` "plugin": "${version}",${body}`;
  }
  const updated = text.replace(field, `${open}${next}${close}`);
  JSON.parse(updated);
  writeFileSync(path, updated);
}

/** The plugin entries for the layers the repo has installed. */
export function installedEntries(manifest, layers) {
  return manifest.plugin.filter((entry) => layers.includes(entry.layer));
}

/** The workspace scope, from the package's name: `@repo/integration-status` → `@repo`. */
export function scopeOf(pkg) {
  const scope = /^(@[^/]+)\//.exec(pkg.name ?? '')?.[1];
  if (!scope) {
    throw new Error(
      `Can't tell the scope from the package name "${pkg.name}": expected @scope/integration-status.`,
    );
  }
  return scope;
}

/**
 * A plugin file filled in for this repo. Plugin files hold no placeholder
 * but __SCOPE__ and the two import prefixes; any other one left means the
 * template is wrong.
 */
export function render(entry, scope, imports = defaultImports(scope)) {
  const text = readFileSync(join(TEMPLATES, entry.template), 'utf8')
    .replace(/\r\n/g, '\n')
    .replaceAll('__UI_IMPORT__', imports.ui)
    .replaceAll('__PRIMITIVES_IMPORT__', imports.primitives)
    .replaceAll('__SCOPE__', scope);
  const left = /__[A-Z][A-Z_]*__/.exec(text);
  if (left) {
    throw new Error(`${entry.template} still has ${left[0]} after filling it in.`);
  }
  return text;
}

/**
 * The repo's own Prettier, with its config, as a function from (text,
 * repo-relative path) to formatted text. Plugin files are compared and
 * written formatted, as the repo's commit hook would leave them. Without
 * Prettier in the repo, text passes through unchanged.
 */
export async function repoFormatter(repo) {
  let prettier;
  try {
    const require = createRequire(join(repo, 'package.json'));
    const loaded = await import(pathToFileURL(require.resolve('prettier')).href);
    // require.resolve finds the CommonJS build, whose API is on `default`.
    prettier = typeof loaded.format === 'function' ? loaded : loaded.default;
  } catch {
    return { name: null, failures: [], format: async (text) => text };
  }
  const failures = [];
  return {
    name: 'prettier',
    // Files Prettier couldn't format: they are compared unformatted, so
    // they may show as different when only the formatting is.
    failures,
    format: async (text, target) => {
      const filepath = join(repo, target);
      try {
        // Files Prettier has no parser for, or ignores, stay as they are.
        const info = await prettier.getFileInfo(filepath);
        if (info.ignored || !info.inferredParser) return text;
        const options = (await prettier.resolveConfig(filepath)) ?? {};
        return await prettier.format(text, { ...options, filepath });
      } catch (error) {
        failures.push(
          `${target}: ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`,
        );
        return text;
      }
    },
  };
}

/** Parses --name value pairs and bare --flags. */
export function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      args[arg.slice(2)] = next;
      i += 1;
    } else {
      args[arg.slice(2)] = true;
    }
  }
  return args;
}

/**
 * Where the page components import each other from (`ui`) and the shadcn
 * primitives (`primitives`: button, input, tabs…). Both default to
 * `<scope>/ui/components`, a flat components folder.
 */
export function defaultImports(scope) {
  return { ui: `${scope}/ui/components`, primitives: `${scope}/ui/components` };
}

/** Import prefixes from the flags, else the lock, else the defaults. */
export function importsFrom(args, lock, scope) {
  return {
    ...defaultImports(scope),
    ...(lock?.imports ?? {}),
    ...(typeof args['ui-import'] === 'string' ? { ui: args['ui-import'] } : {}),
    ...(typeof args['primitives-import'] === 'string'
      ? { primitives: args['primitives-import'] }
      : {}),
  };
}

/** The prefixes to keep in the lock: only when they are not the defaults. */
export function lockedImports(imports, scope) {
  const base = defaultImports(scope);
  return imports.ui === base.ui && imports.primitives === base.primitives
    ? undefined
    : imports;
}

/** Roots from the flags, else the lock, else the defaults. */
export function rootsFrom(args, repo) {
  const fromFlags = {
    ...(typeof args.package === 'string' ? { package: args.package } : {}),
    ...(typeof args.ui === 'string' ? { ui: args.ui } : {}),
  };
  const base = { ...DEFAULT_ROOTS, ...fromFlags };
  const lock = readLock(repo, base);
  return { ...DEFAULT_ROOTS, ...(lock?.roots ?? {}), ...fromFlags };
}
