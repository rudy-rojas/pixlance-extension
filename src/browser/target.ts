/**
 * Compile-time browser target. esbuild replaces `__TARGET__`, so branches for the other
 * target are removed from each bundle. This module is the only place that should read it.
 */
export type BrowserTarget = 'chromium' | 'firefox';

export const TARGET: BrowserTarget = __TARGET__;
export const IS_FIREFOX = TARGET === 'firefox';
export const IS_CHROMIUM = TARGET === 'chromium';
