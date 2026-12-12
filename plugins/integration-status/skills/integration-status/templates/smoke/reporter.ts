import { execFileSync } from 'node:child_process';
import { dirname, relative, resolve } from 'node:path';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type {
  Reporter,
  Suite,
  TestCase,
  TestResult,
} from '@playwright/test/reporter';

import { APP_DOWN } from './app-down';
import type { CheckRecord } from './helpers';
import { EVIDENCE } from '../src/data/evidence';
import type { CheckEvidence } from '../src/types';

/** The attachment name helpers.ts writes each check's record under. */
const ATTACHMENT = 'integration-status';

/*
 * Collects each check's record and writes it out:
 *
 *   smoke/.last-run.json        every run; gitignored; what the notices read
 *   src/data/evidence.ts        only with --record; tracked; what the doc and
 *                               the page show
 *
 * A run of some checks only updates those checks; the rest keep their entry.
 */

/** The package root: `pnpm status:smoke` runs Playwright from there. */
const ROOT = process.cwd();
const LAST_RUN = resolve(ROOT, 'smoke/.last-run.json');
const EVIDENCE_FILE = resolve(ROOT, 'src/data/evidence.ts');
const MAX_SOURCE_LINES = 150;

function today(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function commit(): string | undefined {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

function sourceOf(file: string): string {
  try {
    const lines = readFileSync(file, 'utf8')
      .replaceAll('\r\n', '\n')
      .split('\n');
    return lines.length > MAX_SOURCE_LINES
      ? [...lines.slice(0, MAX_SOURCE_LINES), '// … cut'].join('\n')
      : lines.join('\n').trimEnd();
  } catch {
    return '';
  }
}

/**
 * The file the check was written in. The test itself is declared inside
 * helpers.ts, so its own location is no use; the file suite above it is.
 */
function checkFile(test: TestCase): string {
  let suite: Suite | undefined = test.parent;
  while (suite && suite.type !== 'file') suite = suite.parent;
  return suite?.location?.file ?? test.location.file;
}

/** New results over old ones, without checks whose file is gone. */
function merge(
  before: ReadonlyArray<CheckEvidence>,
  results: ReadonlyArray<CheckEvidence>,
): CheckEvidence[] {
  const byId = new Map(before.map((entry) => [entry.id, entry]));
  for (const entry of results) byId.set(entry.id, entry);
  return (
    [...byId.values()]
      .filter((entry) => existsSync(resolve(ROOT, entry.file)))
      // oxlint-disable-next-line unicorn/no-array-sort -- a fresh array; toSorted needs the es2023 lib
      .sort((a, b) => a.id.localeCompare(b.id))
  );
}

function readLastRun(): CheckEvidence[] {
  try {
    // This reporter wrote the file itself, so its shape is trusted.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const raw = JSON.parse(readFileSync(LAST_RUN, 'utf8')) as {
      entries?: CheckEvidence[];
    };
    return Array.isArray(raw.entries) ? raw.entries : [];
  } catch {
    return [];
  }
}

async function writeEvidence(
  entries: ReadonlyArray<CheckEvidence>,
): Promise<void> {
  let text = [
    "import type { CheckEvidence } from '../types';",
    '',
    '/*',
    ' * Written by `pnpm status:smoke --record`. Do not edit by hand: change the',
    ' * check, run it again and record. One entry per check, its last recorded',
    ' * result. Holds no headers, tokens or bodies.',
    ' */',
    `export const EVIDENCE: ReadonlyArray<CheckEvidence> = ${JSON.stringify(entries, null, 2)};`,
    '',
  ].join('\n');
  try {
    const prettier = await import('prettier');
    const options = (await prettier.resolveConfig(EVIDENCE_FILE)) ?? {};
    text = await prettier.format(text, { ...options, filepath: EVIDENCE_FILE });
  } catch {
    // No Prettier in the repo: plain JSON layout.
  }
  writeFileSync(EVIDENCE_FILE, text);
}

class IntegrationStatusReporter implements Reporter {
  private readonly results = new Map<string, CheckEvidence>();
  /** Checks skipped because their app wasn't running, and the reason. */
  private readonly appDown = new Map<string, string>();
  private readonly date = today();
  private readonly commit = commit();

  printsToStdio(): boolean {
    return false;
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const down = result.annotations.find(
      (annotation) => annotation.type === APP_DOWN,
    );
    if (down?.description) {
      const reason = result.annotations.find(
        (annotation) => annotation.type === 'skip',
      )?.description;
      this.appDown.set(down.description, reason ?? 'its app is not running');
      return;
    }
    const attachment = result.attachments.find(
      (candidate) => candidate.name === ATTACHMENT,
    );
    if (!attachment?.body) return;
    let record: CheckRecord;
    try {
      // Written by helpers.ts in the same run, so its shape is trusted.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      record = JSON.parse(attachment.body.toString('utf8')) as CheckRecord;
    } catch {
      return;
    }
    const absolute = checkFile(test);
    const file = relative(ROOT, absolute).replaceAll('\\', '/');
    // A retry replaces the earlier attempt.
    this.results.set(record.id, {
      ...record,
      file,
      date: this.date,
      ...(this.commit ? { commit: this.commit } : {}),
      retries: result.retry,
      source: sourceOf(absolute),
    });
  }

  async onEnd(): Promise<void> {
    const results = [...this.results.values()];
    const reasons = new Set(this.appDown.values());
    if (reasons.size) {
      console.log(
        `\n${this.appDown.size} screen ${this.appDown.size === 1 ? 'check' : 'checks'} not run (nothing recorded for them):\n${[...reasons].map((reason) => `  - ${reason}`).join('\n')}`,
      );
    }
    if (!existsSync(dirname(LAST_RUN))) return;
    writeFileSync(
      LAST_RUN,
      `${JSON.stringify(
        {
          at: new Date().toISOString(),
          // A check whose app was down didn't run: an earlier unrecorded
          // result for it (say, from an earlier run with the app down) is
          // dropped rather than shown as what the screen does now.
          entries: merge(
            readLastRun().filter((entry) => !this.appDown.has(entry.id)),
            results,
          ),
        },
        null,
        2,
      )}\n`,
    );
    if (process.env.INTEGRATION_STATUS_RECORD === '1') {
      await writeEvidence(merge(EVIDENCE, results));
      console.log(
        `\nRecorded ${results.length} ${results.length === 1 ? 'check' : 'checks'} in src/data/evidence.ts.`,
      );
    } else {
      console.log(
        `\n${results.length} ${results.length === 1 ? 'check' : 'checks'} ran. Nothing recorded; add --record to write the evidence.`,
      );
    }
  }
}

export default IntegrationStatusReporter;
