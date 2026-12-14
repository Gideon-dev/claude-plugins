import { defineConfig } from '@playwright/test';
import { APPS } from '../src/report';
import { APP_IDS } from '../src/types';

/*
 * The smoke layer's Playwright config. `pnpm status:smoke` runs it from the
 * package root, so paths in env and state files are relative to that.
 *
 * Settings come from the environment or from smoke/.env (gitignored):
 *
 *   INTEGRATION_STATUS_API_URL          the test backend, for ask probes
 *   INTEGRATION_STATUS_API_TOKEN        optional bearer token for probes
 *   INTEGRATION_STATUS_APP_URL_<APP>    where an app runs, for module smokes
 *                                       (default http://localhost:<dev port>)
 *
 * <APP> is the app id in capitals with `-` as `_` (super-admin → SUPER_ADMIN).
 */

try {
  process.loadEnvFile('smoke/.env');
} catch {
  // No smoke/.env: the environment has to carry the settings.
}

const token = process.env.INTEGRATION_STATUS_API_TOKEN;

function appUrl(id: string, port: number): string {
  const key = `INTEGRATION_STATUS_APP_URL_${id.toUpperCase().replaceAll('-', '_')}`;
  return process.env[key] ?? `http://localhost:${port}`;
}

export default defineConfig({
  testDir: '.',
  outputDir: './.results',
  fullyParallel: true,
  // One retry: the test backend is shared and sometimes slow. A check that
  // needed it is flagged as flaky on the page.
  retries: 1,
  // A smoke walks several screens, and a dev server compiles each on its
  // first visit.
  timeout: 120_000,
  // The apps under test are dev servers on this machine: keep the load low.
  workers: 4,
  reporter: [['list'], ['./reporter.ts']],
  projects: [
    {
      name: 'probes',
      testMatch: 'asks/**/*.probe.ts',
      use: {
        baseURL: process.env.INTEGRATION_STATUS_API_URL,
        ...(token
          ? { extraHTTPHeaders: { Authorization: `Bearer ${token}` } }
          : {}),
      },
    },
    { name: 'setup', testMatch: 'auth.setup.ts' },
    ...APP_IDS.map((id) => ({
      name: `smoke-${id}`,
      testMatch: `modules/${id}/**/*.smoke.ts`,
      dependencies: ['setup'],
      use: {
        baseURL: appUrl(id, APPS[id].port),
        // A click that finds nothing fails its own step, not the whole check.
        actionTimeout: 20_000,
        // Written by auth.setup.ts before any smoke runs.
        storageState: `smoke/.auth/${id}.json`,
      },
    })),
  ],
});
