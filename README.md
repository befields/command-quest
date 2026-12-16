# Command Quest

A typing adventure on the command line, in one offline HTML file.

The Operator, a big-headed toy hero in a red fedora, walks Shell Street, a cozy diorama town of stacked folder-houses. Enemies step out, and you have a few seconds to type a command into the terminal at the bottom of the screen. Each good word throws a glowing hit; `Enter` runs the command. If it does the job, the enemy pops. A wrong command or a timeout sends you back to the start of the level, never the start of the game.

Commands are judged by running them in a small simulated Linux (files, hidden files, folders, a working directory), not by matching text. So `ls -a`, `ls -la` and `ls --all` all show hidden files, and `cp notes.txt /tmp` equals `cp ./notes.txt /tmp/`.

Private learning game. Not for the Presentation Hub.

## World 1: Shell Street

`ls`, `cd`, `pwd`, `cat`, `cp`, `mv`, `mkdir`, `rm` (and `rmdir`). Three levels and a boss:

| Level | Timer (Expert / Easy) | Prompts |
| --- | --- | --- |
| Front Door | 8 s / 14 s | "Type: `pwd`", then "bash: list files" |
| Folder Row | 6.7 s / 11.7 s | bash requests, then goals ("show every file here, hidden ones too, in long format") |
| Archive Alley | 5.3 s / 9.3 s | goals: rename, move, copy a folder, remove |
| The Runaway Log Blob (boss) | 4 s per command, 2 or 3 commands on one clock | goals and a first `&&` combination |

- **Easy** (the default): the timer is 1.75 times longer and the syntax pattern shows faintly behind your typing (`cp <file> <dest>`).
- **Expert**: the short timer, no hints. The mode is kept in `localStorage`.
- **Power-ups** on the path: coffee (+3 s, `Alt+C`), Tab completion (`Tab` finishes the command name), man page (`Alt+M` shows the syntax pattern), sudo shield (absorbs one miss by itself).
- After a kill, one line explains the command. After a death, you see why, what your command printed, the accepted answers and the man page line.
- **Practice room**: every challenge with no timer, plus a free shell.
- **Settings**: mode, Low graphics (turns off the tilt-shift blur, shadows and bloom), theme (light is a late afternoon, dark is dusk), music and sound volume.
- Music and sound are made at run time with Web Audio; no audio files.

## Worlds 2 to 5

Each world has three levels and a boss, and the same rules as World 1 (timers, power-ups, Practice, Easy and Expert). Each also has its own facts file with every accepted command form and how it was checked against real Fedora 45: [World 2](docs/facts-w2.md), [World 3](docs/facts-w3.md), [World 4](docs/facts-w4.md), [World 5](docs/facts-w5.md).

**World 2: Pipe Works.** Text and pipes: `grep` picks lines out, `sort` and `uniq` put them in order and count them, `wc` measures, `head`, `tail` and `cut` slice, and `|`, `>`, `>>` and `tee` move the text along.

| Level | What it teaches |
| --- | --- |
| Drip Lane | find the lines that matter |
| Valve Yard | put it in order, then count it |
| Tank Row | slice it, save it, add to it |
| The Great Clog (boss) | two rounds of pipelines on one timer |

**World 3: Permission Peak.** Users, groups and permissions: read the locks, change them, then borrow root.

| Level | What it teaches |
| --- | --- |
| Trailhead Locks | who am I, and who may do what (`whoami`, `id`, `ls -l`) |
| Switchback Gates | `chmod`, octal and symbolic |
| Root Ridge | `sudo`, `chown`, `chgrp` and `sudo tee` |
| The Root Troll (boss) | three rounds, several commands on one timer |

**World 4: Seeker's Woods.** Finding files with `find` and the lines inside them with `grep -r`.

| Level | What it teaches |
| --- | --- |
| Mossy Gate | find it by name, find it by type |
| Thicket | narrow the search (size, owner, permissions, depth, not and or) |
| Lantern Grove | search inside the files, then act on what `find` found |
| The Bramble Hoarder (boss) | two rounds, several commands on one timer |

**World 5: Service Harbor.** Services and packages on a pretend Fedora machine: `systemctl`, `dnf`, `rpm` and `sudo`.

| Level | What it teaches |
| --- | --- |
| Lighthouse Watch | which services are running |
| Engine Room | start, stop and enable, with `sudo` |
| Cargo Docks | find, install and remove packages |
| The Fog Kraken (boss) | three rounds, several commands on one timer |

## The worlds

Command Quest is the game; each world is a place in it, one place per skill.

| World | Place | Skill | Status |
| --- | --- | --- | --- |
| 1 | Shell Street | files and folders: `pwd`, `ls`, `cd`, `cat`, `cp`, `mv`, `mkdir`, `rm` | Playable |
| 2 | Pipe Works | pipes and text: `\|`, `grep`, `sort`, `uniq`, `wc`, `head`, `tail`, `cut`, `>`, `>>`, `tee` | Playable |
| 3 | Permission Peak | users and permissions: `whoami`, `id`, `ls -l`, `chmod`, `sudo`, `chown`, `chgrp`, `sudo tee` | Playable |
| 4 | Seeker's Woods | finding things: `find` and `grep -r` | Playable |
| 5 | Service Harbor | services and packages: `systemctl`, `dnf`, `rpm`, `sudo` | Playable |

The list lives in `src/game/worlds.ts`.

## Two editions

One source, two files, both from `npm run build`:

| File | Edition | Branding |
| --- | --- | --- |
| `command-quest.html` | Red Hat | the official Red Hat logo (title and world-clear cards), Red Hat Display, Text and Mono, a trademark line |
| `command-quest-open.html` | general | none: system fonts and the game's own wordmark |

Everything Red Hat-specific lives in `src/brand.ts` behind a build-time flag (`EDITION=open vite build` for the general one), so the general file carries no logo or font bytes at all. `tests/editions-test.cjs` checks both files and what each shows, light and dark, on a phone and a desktop.

## Build and test

Node.js 22 or later, and Google Chrome or Playwright's Chromium for the browser checks.

```bash
npm ci
npm run build        # unit tests, typecheck, then both editions → command-quest.html, command-quest-open.html
npm test             # every group, two at a time
node tests/run-all.cjs unit mutation offline   # some groups
```

| Group | What it checks |
| --- | --- |
| `unit` | the simulated shell (`tests/shell.test.ts`), the judge (`tests/judge.test.ts`), every world's answers (`tests/content.test.ts`), the real shell (`tests/real-shell.test.ts`), real tools (145 cases compared with real GNU tools, `tests/real-tools.test.ts`) and the tools tests (`tests/tools.test.ts`) |
| `mutation` | breaks the shell or the judge 15 ways in a scratch copy; the unit tests must catch every one (`tests/mutation.mjs`) |
| `offline` | strict CSP, no network APIs or web URLs in the file, the build guard fails on each network API, zero network requests in a session (`tests/offline-test.cjs`) |
| `play-easy`, `play-expert` | a Playwright walk-through of every level and the boss, then deaths, timeouts, power-ups, pause, Practice and settings (`tests/play-test.cjs`) |
| `worlds` | plays Worlds 2 to 5 start to finish with real key presses (`tests/worlds-test.cjs`) |
| `worlds-open` | the same in the general edition, Expert, dark (`tests/worlds-test.cjs`) |
| `editions` | the Red Hat and general editions: logo, fonts and trademark line only in the Red Hat one, light and dark, phone and desktop (`tests/editions-test.cjs`) |
| `sizes-light`, `sizes-dark` | 390×844 to 2560×1440, full graphics: layout, text size, touch targets, screenshots in `shots/` (`tests/sizes-test.cjs`) |

Hash options for checks: `#fast=1` (quick walks; cards wait for Enter), `#theme=light|dark`, `#q=low`.

## Install (Linux)

```bash
tools/install-linux.sh
```

Copies `command-quest.html` (the Red Hat edition) to `~/Games/CommandQuest` and adds Command Quest to the app launcher.

## How it is made

- TypeScript, Three.js, Vite and `vite-plugin-singlefile`, the same pipeline as Signed & Sealed.
- The Operator is an original sculpted, textured and rigged toy figure (`assets/operator.glb`, about 2 MB, made with Magnific from an original concept, `assets/operator-concept.png`). It is posed by hand every frame in `src/render/actors.ts` (walk, idle, cast, fall), and `src/render/glb.ts` reads it from bytes already in the page, so nothing is fetched. The 19 enemies, the folder-houses and the props are built in code from rounded primitives. All characters and art are original.
- `tools/postbuild.mjs` adds a hash-based Content Security Policy (`default-src 'none'`, `connect-src 'none'`) and fails the build if `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` or `EventSource` appear, or any web URL other than a W3C namespace.
- Text reaches the page only through `textContent`.
- `docs/facts.md` lists every accepted command form with links to the man pages and manuals it was checked against; Worlds 2 to 5 have their own: [`facts-w2.md`](docs/facts-w2.md), [`facts-w3.md`](docs/facts-w3.md), [`facts-w4.md`](docs/facts-w4.md), [`facts-w5.md`](docs/facts-w5.md).

## Licence

Apache License 2.0 (see `LICENSE`). It covers the code, the original art (the Operator model and its concept image, the enemies, the town, the icon), the music and the text. It does not cover the official Red Hat logo or the Red Hat fonts (SIL OFL 1.1) in the Red Hat edition; see `NOTICE.md`. To contribute, see `CONTRIBUTING.md`.
