# Command Quest: security notes (2026-12-15)

- **One offline file.** Everything is inlined. CSP: `default-src 'none'`, scripts and styles by SHA-256 hash only (no `unsafe-inline`, no `unsafe-eval`), `img-src data: blob:`, `connect-src 'none'`, `media-src 'none'`, `worker-src 'none'`, `frame-src 'none'`, `base-uri 'none'`, `form-action 'none'`.
- **The hero model.** `assets/operator.glb` is inlined as base64 by a small Vite plugin (`virtual:operator-glb`) and read by `src/render/glb.ts`, which parses the GLB bytes in memory and decodes its embedded JPEG with `createImageBitmap(Blob)`: no URL, no `fetch`, no `blob:` URL. three's `GLTFLoader` is not used because it pulls in `FileLoader` and `ImageBitmapLoader`, which call `fetch`. The parser only reads the one model the build bundles; it never sees outside input.
- **No network.** The build fails on `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` and `EventSource`, and on any web URL that is not a W3C namespace identifier. `tests/offline-test.cjs` proves the guard fails on each API, and that a session makes zero requests with no CSP violations.
- **Player input** is only ever parsed by the simulated shell (`src/shell/`), which works on an in-memory tree; it never touches the real filesystem, `eval` or the DOM. Output goes to the page through `textContent` (see `src/ui/dom.ts`); no `innerHTML` anywhere.
- **Inline styles** are set through CSSOM (`el.style.cssText`), which the CSP allows, instead of `style` attributes, which it blocks.
- **Storage:** `localStorage` holds settings and progress only (`command-quest.settings`, `command-quest.progress`, `command-quest.mode`), parsed defensively (bad values fall back to defaults).
- **Leaderboard:** none. An online leaderboard needs Benny's ruling first.
