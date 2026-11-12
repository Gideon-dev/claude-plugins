import type { Ask } from '../types';

/*
 * Every ask to the backend and product. A module lists the ids it is blocked
 * or limited by; an ask's apps come from those modules (plus `apps`). Keep
 * each `what` to the ask itself and each `why` to what it breaks for people.
 * Mark an ask fixed (`status`, `fixed`) rather than deleting it.
 */
export const ASKS: ReadonlyArray<Ask> = [];
