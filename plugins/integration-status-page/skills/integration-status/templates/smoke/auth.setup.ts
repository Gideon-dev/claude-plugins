import { mkdirSync, writeFileSync } from 'node:fs';
import { test as setup } from '@playwright/test';
import { APP_IDS, type AppId } from '../src/types';

/*
 * Runs once before the module smokes and leaves one signed-in browser state
 * per app in smoke/.auth/<app>.json (gitignored).
 *
 * Out of the box every app gets an empty, signed-out state, which is right
 * for public screens. To smoke screens behind sign-in, fill `signIn` for the
 * apps that need it. Credentials come from smoke/.env, never from the code:
 *
 *   INTEGRATION_STATUS_<APP>_EMAIL / INTEGRATION_STATUS_<APP>_PASSWORD
 *
 * Use a dedicated test account. Its password ends up nowhere but that file.
 */

const EMPTY_STATE = JSON.stringify({ cookies: [], origins: [] });

function statePath(id: AppId): string {
  return `smoke/.auth/${id}.json`;
}

/**
 * Signs in to one app and saves its state. Return false to leave the app
 * signed out.
 *
 * Example, through the app's own sign-in form:
 *
 *   const key = id.toUpperCase().replaceAll('-', '_');
 *   const email = process.env[`INTEGRATION_STATUS_${key}_EMAIL`];
 *   const password = process.env[`INTEGRATION_STATUS_${key}_PASSWORD`];
 *   if (!email || !password) return false;
 *   const context = await browser.newContext({ baseURL });
 *   const page = await context.newPage();
 *   await page.goto('/sign-in');
 *   await page.getByLabel('Email').fill(email);
 *   await page.getByLabel('Password').fill(password);
 *   await page.getByRole('button', { name: 'Sign in' }).click();
 *   await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'));
 *   await context.storageState({ path: statePath(id) });
 *   await context.close();
 *   return true;
 *
 * (Add `{ browser }` to the setup callback below and pass it, with the
 * app's base URL, to this function.)
 */
async function signIn(_id: AppId): Promise<boolean> {
  return false;
}

setup('sign in to each app', async () => {
  mkdirSync('smoke/.auth', { recursive: true });
  for (const id of APP_IDS) {
    if (!(await signIn(id))) writeFileSync(statePath(id), EMPTY_STATE);
  }
});
