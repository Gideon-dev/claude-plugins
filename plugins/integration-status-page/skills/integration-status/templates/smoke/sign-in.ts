import type { SignInContext } from './helpers';

/*
 * How each app signs in, for the module smokes. This file is the repo's
 * own: updating the plugin never changes it.
 *
 * Out of the box every app stays signed out, which is right for public
 * screens. To smoke screens behind sign-in, sign in here for the apps that
 * need it and save the state to `statePath`. Credentials come from
 * smoke/.env, never from the code:
 *
 *   INTEGRATION_STATUS_<APP>_EMAIL / INTEGRATION_STATUS_<APP>_PASSWORD
 *
 * Use a dedicated test account. Its password ends up nowhere but that file.
 *
 * Example, through the app's own sign-in form:
 *
 *   const email = credential('EMAIL');
 *   const password = credential('PASSWORD');
 *   if (!email || !password) return false;
 *   const context = await browser.newContext({ baseURL });
 *   const page = await context.newPage();
 *   await page.goto('/sign-in');
 *   await page.getByLabel('Email').fill(email);
 *   await page.getByLabel('Password').fill(password);
 *   await page.getByRole('button', { name: 'Sign in' }).click();
 *   await page.waitForURL((url) => !url.pathname.startsWith('/sign-in'));
 *   await context.storageState({ path: statePath });
 *   await context.close();
 *   return true;
 */

/** Signs in to one app and saves its state. Return false to leave it signed out. */
export async function signIn(_context: SignInContext): Promise<boolean> {
  return false;
}
