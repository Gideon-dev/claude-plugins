import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { notFound } from 'next/navigation';
import { parseRun } from '__SCOPE__/integration-status/evidence';
import { getAppReport } from '__SCOPE__/integration-status/report';
import type { CheckEvidence } from '__SCOPE__/integration-status/types';
import { IntegrationStatusPage } from '__SCOPE__/ui/components/integration-status-page';

export const metadata: Metadata = {
  title: 'Integration status',
  robots: { index: false, follow: false },
};

/**
 * What the last smoke run on this machine found (gitignored, so it exists
 * only where the suite was run: a developer's checkout, never a deployed
 * build). Missing or unreadable means nothing to add.
 */
async function lastRun(): Promise<CheckEvidence[]> {
  try {
    const file = resolve(
      process.cwd(),
      '../../packages/integration-status/smoke/.last-run.json',
    );
    return parseRun(JSON.parse(await readFile(file, 'utf8')));
  } catch {
    return [];
  }
}

/**
 * What this app has wired to the backend, every ask holding the rest up and
 * the checks behind them (data: packages/integration-status). A 404 unless
 * INTEGRATION_STATUS_PAGE is "on", read per request so a container needs a
 * restart, not a rebuild.
 */
export default async function IntegrationStatusRoute() {
  await connection();
  if (process.env.INTEGRATION_STATUS_PAGE !== 'on') notFound();
  return (
    <IntegrationStatusPage
      report={getAppReport('__APP_ID__', await lastRun())}
      today={new Date().toISOString().slice(0, 10)}
    />
  );
}
