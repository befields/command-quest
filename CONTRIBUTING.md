# Contributing to Command Quest

Thanks for helping. Small pull requests are easiest to review: one idea per pull request.

## Good ways to help

- New challenges for any of the five worlds, or ideas for a sixth (networking, processes, archives)
- Commands the simulated shell gets wrong compared with real bash and coreutils
- Enemies, props and music, built in the same rounded-toy style
- Translations
- Accessibility and small-screen fixes

## Build and test

Node.js 22 or later, and Google Chrome or Playwright's Chromium.

```bash
npm ci
npm run build   # unit tests, typecheck, then both editions → command-quest.html, command-quest-open.html
npm test        # every test group: unit, mutation, offline, both play-throughs, every screen size
```

A change to the shell or the judge needs a test in `tests/`. A new command form also needs a line in `tests/real-shell.test.ts`, which runs it in real bash. See [`docs/development.md`](docs/development.md) for every test group.

## Two editions

The Red Hat edition (`command-quest.html`) shows the official logo and uses the Red Hat fonts; the general edition (`command-quest-open.html`) has neither. Keep everything Red Hat-specific in `src/brand.ts`, behind `__EDITION__`, and keep both editions working: `tests/editions-test.cjs` checks them.

## House rules

- One offline file. No network calls, no tracking, no external scripts. The build fails on any network API.
- Every command fact is checked against the official man page or manual. Add the page you checked to `docs/facts.md` (or the world's `docs/facts-w2.md` … `docs/facts-w5.md`) and to the pull request.
- Original art, music, levels and ideas only. No characters, art or levels from other games, and nothing generated from someone else's work.
- Keyboard, touch, light and dark modes, Low graphics and reduced motion must keep working.
- Text reaches the page only through `textContent`.
- Official logos and fonts are used unaltered.

## Found a bug?

Open an issue with the world and level, the command you typed, what you expected and what happened, plus your browser and screen size. If the simulated shell disagrees with real bash, paste what real bash prints.

## Licence

By sending a pull request you agree that your contribution is licensed under the Apache License 2.0, the same as the rest of this repository (see `LICENSE`).
