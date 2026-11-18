/**
 * Lets Node run the package's TypeScript sources directly (type stripping,
 * Node 22.18+). Their relative imports have no extension, as the bundlers
 * expect, so a resolve hook tries `.ts` when the plain specifier is not
 * found. Import this file first, then `await import('../src/….ts')`.
 */
import { registerHooks } from 'node:module';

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
