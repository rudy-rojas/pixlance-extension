# Technology Justification

| Area | Choice | Reason | Rejected alternatives |
|---|---|---|---|
| Language | TypeScript (strict) | Type safety across message passing, settings schema and browser adapters; compiles to plain JS. | Plain JS (weaker refactoring safety). |
| Bundler | esbuild driven by a small Node build script (`scripts/build.mjs`) | Fast, single dependency, handles multiple entry points and per-target defines; manifest generation is trivial in a script. | Vite/WXT/Plasmo (larger dependency trees and framework lock-in for a small extension). |
| API shim | Own thin wrapper over `globalThis.browser ?? globalThis.chrome` | MV3 Chromium APIs return promises; Firefox `browser.*` is promise-based. A ~50-line shim covers the differences we use. | `webextension-polyfill` (extra dependency, not needed for MV3 promise APIs). |
| UI | Vanilla TS + CSS custom properties | Two small pages; no framework needed; keeps package small and CSP-simple. | React/Svelte. |
| PNG encoding | `fflate` (zlib) + own PNG writer | Tiny (~8 KB used), no WASM, enables real compression levels. | UPNG.js + pako (larger), WASM oxipng (CSP + size). |
| Unit tests | Vitest | Native TS, fast, Node environment for pure modules. | Jest (slower TS setup). |
| Browser tests | Playwright (Chromium + Firefox engines) | Runs encoder/decoder tests in real browsers; loads the unpacked Chromium extension for integration tests. | Puppeteer (Chromium only). |
| Firefox tooling | `web-ext` (lint, build, run) | Mozilla's official validator — the same checks AMO runs. | — |
| Lint/format | ESLint (typescript-eslint) + Prettier | Standard, consistent. | — |
| Packaging | Node script producing ZIPs (fflate) + `web-ext build` for Firefox | Deterministic, inspectable output. | — |

Runtime dependencies: **one** (`fflate`). Everything else is development-only.
