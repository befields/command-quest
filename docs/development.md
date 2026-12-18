# Developing Command Quest

How the game is built, tested and laid out. The [README](../README.md) has the short version.

## Run it

Play it in the arcade, or build it (below; the built files aren't committed) and open `command-quest.html` or `command-quest-open.html` in a browser. The built file is one offline page: no network, no install. To install it on Linux:

```bash
tools/install-linux.sh
```

Copies `command-quest.html` (the Red Hat edition) to `~/Games/CommandQuest` and adds Command Quest to the app launcher.

## Build and test

Node.js 22 or later, and Google Chrome or Playwright's Chromium for the browser checks.

```bash
npm ci
npm run build        # unit tests, typecheck, then both editions → command-quest.html, command-quest-open.html
npm run build:fast   # typecheck, then both editions (skips the unit tests)
npm test             # every group, two at a time
node tests/run-all.cjs unit mutation offline   # some groups
```

| Group | What it checks |
| --- | --- |
| `unit` | the simulated shell (`tests/shell.test.ts`), the judge (`tests/judge.test.ts`), every world's answers (`tests/content.test.ts`), the learning rules: every retry variant is a working level, the answers shown are standard forms, objectives and cheat sheets, DNF 4 on RHEL (`tests/learning.test.ts`), the real shell (`tests/real-shell.test.ts`), real tools (145 cases compared with real GNU tools, `tests/real-tools.test.ts`) and the tools tests (`tests/tools.test.ts`) |
| `mutation` | breaks the shell or the judge 15 ways in a scratch copy; the unit tests must catch every one (`tests/mutation.mjs`) |
| `offline` | strict CSP, no network APIs or web URLs in the file, the build guard fails on each network API, zero network requests in a session (`tests/offline-test.cjs`) |
| `play-easy`, `play-expert` | a Playwright walk-through of every level and the boss, then the miss card, death and restart with new names, timeouts, power-ups, pause, the run review, Practice and settings (`tests/play-test.cjs`) |
| `learning`, `learning-open` | following on-screen prompts alone does not clear a level (field guides included); the guide fits a phone, light and dark; the end screen after a loss teaches; a missed goal comes back; the objectives match the README; the learned log (`tests/learning-test.cjs`) |
| `worlds` | plays Worlds 2 to 5 start to finish with real key presses, with the review rounds, each world's cheat sheet, and the Expert final (`tests/worlds-test.cjs`) |
| `worlds-open` | the same in the general edition, Expert, dark (`tests/worlds-test.cjs`) |
| `editions` | the Red Hat and general editions: logo, fonts and trademark line only in the Red Hat one, light and dark, phone and desktop (`tests/editions-test.cjs`) |
| `demo`, `demo-open` | attract mode: `?demo=1` plays World 1 within seconds with the DEMO label, `label=0` hides it, a key or a click goes back to the title without starting anything, nothing is saved, it is silent, 20 s idle starts it, reduced motion keeps it from starting by itself (`tests/demo-test.cjs`) |
| `sizes-light`, `sizes-dark` | 390×844 to 2560×1440, full graphics: layout, text size, touch targets, screenshots in `shots/` (`tests/sizes-test.cjs`) |

Set `CHROME_PATH` to run the browser checks in an installed Chrome instead of Playwright's Chromium.

CI runs every group on every pull request and every push to main: the build (with the unit tests), the unit and mutation tests against the runner's real bash and GNU tools, and each browser group as its own job in headless Chrome. CodeQL, a gitleaks secret scan and a dependency review run alongside, and an OWASP ZAP scan of the built game runs on pushes to main and weekly.

Hash options for checks: `#fast=1` (quick walks; cards wait for Enter), `#theme=light|dark`, `#q=low`, `#seed=N` (fixes the retry names and orders), `#attract=0` (no idle demo: the checks set it so a slow page left on the title isn't taken over; the demo group leaves it on).

## Two editions

One source, two files, both from `npm run build`:

| File | Edition | Branding |
| --- | --- | --- |
| `command-quest.html` | Red Hat | the official Red Hat logo (title and world-clear cards), Red Hat Display, Text and Mono, a trademark line |
| `command-quest-open.html` | general | none: system fonts and the game's own wordmark |

World 5 differs too: the Red Hat edition plays it on RHEL 10 (DNF 4), the general edition on Fedora 45 (DNF5).

Everything Red Hat-specific lives in `src/brand.ts` behind a build-time flag (`EDITION=open vite build` for the general one), so the general file carries no logo or font bytes at all. `tests/editions-test.cjs` checks both files and what each shows, light and dark, on a phone and a desktop.

## How it is made

- TypeScript, Three.js, Vite and `vite-plugin-singlefile`, the same pipeline as Signed & Sealed.
- The Operator is an original sculpted, textured and rigged toy figure (`assets/operator.glb`, about 2 MB, made with Magnific from an original concept, `assets/operator-concept.png`). It is posed by hand every frame in `src/render/actors.ts` (walk, idle, cast, fall), and `src/render/glb.ts` reads it from bytes already in the page, so nothing is fetched. The enemies of every world, the folder-houses and the props are built in code from rounded primitives. All characters and art are original.
- `tools/postbuild.mjs` adds a hash-based Content Security Policy (`default-src 'none'`, `connect-src 'none'`) and fails the build if `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` or `EventSource` appear, or any web URL other than a W3C namespace.
- Text reaches the page only through `textContent`.
- [`docs/facts.md`](facts.md) lists every accepted command form with links to the man pages and manuals it was checked against; Worlds 2 to 5 have their own: [`facts-w2.md`](facts-w2.md), [`facts-w3.md`](facts-w3.md), [`facts-w4.md`](facts-w4.md), [`facts-w5.md`](facts-w5.md).

Project layout:

```
src/main.ts            entry point: title, game and practice screens
src/store.ts           settings and progress, kept in localStorage
src/game/              the game loop, the five worlds (world1.ts … world5.ts) and their registry (worlds.ts)
src/shell/             the simulated shell (files, users, permissions, text tools, find, services) and the judge
src/render/            Three.js stage, the town, the Operator, each world's enemies and theme, effects
src/ui/                terminal, screens and styles
src/audio/             music and sound, synthesized with Web Audio
src/brand.ts           everything edition-specific
assets/                the Operator model and concept, Red Hat logo and fonts (Red Hat edition only)
tools/                 postbuild.mjs (CSP and network guard), install-linux.sh
tests/                 every test group (run-all.cjs)
docs/                  facts files, playing.md, development.md, the security review, the arcade card and screenshots
```
