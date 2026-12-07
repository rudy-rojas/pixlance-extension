/**
 * Single access point to the WebExtension API.
 *
 * Firefox exposes the promise-based `browser` namespace (and a `chrome` alias); Chromium MV3
 * exposes `chrome`, whose APIs also return promises when no callback is passed. Pixlance only
 * uses the promise form, so a namespace selection is enough and no polyfill is needed.
 * Typings come from @types/chrome; Firefox-only differences are handled in adapters.
 */

type ExtensionGlobals = typeof globalThis & { browser?: typeof chrome; chrome?: typeof chrome };

function resolveApi(): typeof chrome {
  const scope = globalThis as ExtensionGlobals;
  const api = scope.browser ?? scope.chrome;
  if (!api?.runtime) {
    throw new Error('Pixlance must run inside a WebExtension context.');
  }
  return api;
}

export const api: typeof chrome = resolveApi();
