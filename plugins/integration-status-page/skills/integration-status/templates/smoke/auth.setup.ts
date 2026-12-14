import { mkdirSync, writeFileSync } from 'node:fs';
import { test as setup } from '@playwright/test';

import { appBaseURL, credentialOf, statePath } from './helpers';
import { signIn } from './sign-in';
import { APP_IDS } from '../src/types';

/*
 * Runs once before the module smokes and leaves one browser state per app
 * in smoke/.auth/<app>.json (gitignored). How each app signs in is the
 * repo's own code, in smoke/sign-in.ts; this file only calls it.
 */

const EMPTY_STATE = JSON.stringify({ cookies: [], origins: [] });

setup('sign in to each app', async ({ browser }) => {
  mkdirSync('smoke/.auth', { recursive: true });
  for (const id of APP_IDS) {
    const signedIn = await signIn({
      browser,
      id,
      baseURL: appBaseURL(id),
      statePath: statePath(id),
      credential: (name) => credentialOf(id, name),
    });
    if (!signedIn) writeFileSync(statePath(id), EMPTY_STATE);
  }
});
