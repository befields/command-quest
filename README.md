<div align="center">

<a href="https://befields.github.io/arcade-remix/#play=command-quest"><img src="docs/screenshots/shell-street.webp" alt="Command Quest: the Operator in his red fedora on a winding path through Shell Street's folder-houses, facing the Lost Echo wisp, with the prompt 'Type: pwd' and the terminal at the bottom" width="800"></a>

# Command Quest

**A 3D typing adventure on the command line: beat each enemy by typing a real Linux command.**

[![Play in your browser](https://img.shields.io/badge/play-in_your_browser-2f6fd6)](https://befields.github.io/arcade-remix/#play=command-quest)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![One HTML file](https://img.shields.io/badge/one-HTML_file-555)](#build-and-test)
[![Works offline](https://img.shields.io/badge/works-offline-2e7d32)](docs/security.md)
[![CI](https://github.com/befields/command-quest/actions/workflows/ci.yml/badge.svg)](https://github.com/befields/command-quest/actions/workflows/ci.yml)
[![CodeQL](https://github.com/befields/command-quest/actions/workflows/codeql.yml/badge.svg)](https://github.com/befields/command-quest/actions/workflows/codeql.yml)
[![Security](https://github.com/befields/command-quest/actions/workflows/security.yml/badge.svg)](https://github.com/befields/command-quest/actions/workflows/security.yml)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/befields/command-quest/badge)](https://scorecard.dev/viewer/?uri=github.com/befields/command-quest)

### [▶ Play now](https://befields.github.io/arcade-remix/#play=command-quest)

</div>

## What it is

A typing adventure on the command line, in one offline HTML file.

The Operator, a big-headed toy hero in a red fedora, walks Shell Street, a cozy diorama town of stacked folder-houses. Enemies step out, and you have a few seconds to type a command into the terminal at the bottom of the screen. Each good word throws a glowing hit; `Enter` runs the command. If it does the job, the enemy pops and one line says what the command did. A first miss stops the clock and shows what happened, the syntax pattern and the man page line, then gives you the same enemy again; what you missed comes back at the end of the level. A second miss on the same enemy shows the right answers and why, and starts the level again with other file names and a new order, never the start of the game.

Commands are judged by running them in a small simulated Linux (files, hidden files, folders, a working directory), not by matching text. So `ls -a`, `ls -la` and `ls --all` all show hidden files, and `cp notes.txt /tmp` equals `cp ./notes.txt /tmp/`.

Five worlds, from Shell Street to Service Harbor, each with three levels and a boss.

Typing · Linux, Bash, command line, permissions, services · up to 15 minutes a world · 1 player · keyboard or touch.

## What you'll learn

The title screen and each world's first level say the same:

**World 1, Shell Street** (files and folders)
- Find out where you are and what is there: pwd, ls, ls -a, ls -l
- Move around with cd, using .., ~ and full paths
- Make, copy, move and remove files and folders: mkdir -p, cp -r, mv, rm, rmdir

**World 2, Pipe Works** (pipes and text)
- Pick out the lines you need with grep and its flags (-i, -c, -v, -n, -E)
- Sort, count and slice text: sort, uniq -c, wc -l, head, tail, cut
- Join commands with | and save their output with >, >> and tee

**World 3, Permission Peak** (users and permissions)
- Read who may do what: whoami, id, ls -l and its permission letters
- Change permissions with chmod, in octal (600, 755) and symbolic (u+x, go-w) forms
- Use sudo carefully: chown, chgrp and sudo tee for files root owns

**World 4, Seeker's Woods** (finding things)
- Find files by name, case, type, size, owner and permissions with find
- Narrow a search with -maxdepth, ! (not) and -o (or)
- Search inside files with grep -r, and act on what find found with -exec and -delete

**World 5, Service Harbor** (services and packages)
- Check services with systemctl: status, is-active, is-enabled, --failed
- Start, stop, restart, enable and disable services with sudo systemctl
- Search, inspect, install and remove packages with dnf, and ask the package database with rpm -q

After all five, the **Expert final** checks it: ten goals, two from each world, on Expert timers with no hints.

Every accepted command form is checked against the man pages and manuals and against real Fedora 45 (and World 5's package output in the Red Hat edition against DNF 4 on RHEL); see [`docs/facts.md`](docs/facts.md) and the per-world facts files below.

## How to play

Pick a world on the title screen (each one opens when you clear the one before), choose Easy or Expert, and walk. When an enemy steps out, type the command it asks for and press `Enter`. The prompts start as "Type: `pwd`", move on to bash requests ("bash: list files") and end as plain goals ("show every file here, hidden ones too, in long format"); bosses want two or three commands on one clock.

- **The field guide** (Easy): the first time a goal needs a command form you haven't beaten yet, a card shows it among four or five related forms, each with one line on what it does. The clock waits; press `Enter` and the card goes, then type it from memory. No guide on comebacks, review rounds or the Expert final, and none in Expert.
- **A miss** stops the clock. A card says what happened, shows what your command printed, the syntax pattern and the man page line, and holds until you press `Enter`. Then you get the same enemy again with a full clock.
- **A second miss** on the same enemy ends the attempt: the card shows the right answers (the standard forms) and why they work. The level starts again with other file names and a new enemy order, so read each goal instead of replaying from memory.
- **Comebacks:** everything you missed comes back at the end of the level, under other names, with no second try and no hints.
- **Review rounds:** level 2 of Worlds 2 to 5 ends with two goals from earlier worlds.
- **The run review:** when a run ends (a world cleared, or End run after a death, or Quit from the pause menu) a card lists what you can now do, every miss with the right answer and why, where to go deeper (`man` pages, docs) and what to play next.
- **Cheat sheet:** each world-clear card has the world's commands in one list.
- **What you've learned:** every command you beat, with its one-line explanation, is kept on the title screen, by world.
- **The Expert final:** once World 5 is clear, ten goals from all five worlds on Expert timers.


| Key | Does |
| --- | --- |
| Typing + `Enter` | Run the command |
| `Tab` | Tab completion power-up: finishes the command name |
| `Alt+C` | Coffee power-up: +3 seconds |
| `Alt+M` | Man page power-up: shows the syntax pattern |
| `Up` / `Down` | Command history |
| `Esc` | Pause |

On a touch screen, tap the terminal to type and tap the power-up and pause buttons at the top right. The sudo shield works by itself.

## Screenshots

<table>
  <tr>
    <td><img src="docs/screenshots/world-picker.webp" alt="The title screen of the general edition: the five worlds, Easy and Expert, the levels of Shell Street, Practice room, How to play and Settings"></td>
    <td><img src="docs/screenshots/pipe-works.webp" alt="Pipe Works: the Tally Gauge asks to count the lines with WARN in pump.log, with grep output above the prompt"></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/root-troll.webp" alt="Permission Peak's boss, the Root Troll, among padlocked boxes: make the user deploy and the group deploy own /opt/peak/deploy.sh"></td>
    <td><img src="docs/screenshots/missed-goal.webp" alt="The 'It ran, but missed the goal' card after a second miss: what happened, the right answers, why they work, the syntax pattern and the man page line"></td>
  </tr>
</table>

## The five worlds


Command Quest is the game; each world is a place in it, one place per skill.

| World | Place | Skill | Status |
| --- | --- | --- | --- |
| 1 | Shell Street | files and folders: `pwd`, `ls`, `cd`, `cat`, `cp`, `mv`, `mkdir`, `rm` | Playable |
| 2 | Pipe Works | pipes and text: `\|`, `grep`, `sort`, `uniq`, `wc`, `head`, `tail`, `cut`, `>`, `>>`, `tee` | Playable |
| 3 | Permission Peak | users and permissions: `whoami`, `id`, `ls -l`, `chmod`, `sudo`, `chown`, `chgrp`, `sudo tee` | Playable |
| 4 | Seeker's Woods | finding things: `find` and `grep -r` | Playable |
| 5 | Service Harbor | services and packages: `systemctl`, `dnf`, `rpm`, `sudo` | Playable |

The list lives in `src/game/worlds.ts`.

### World 1: Shell Street

`ls`, `cd`, `pwd`, `cat`, `cp`, `mv`, `mkdir`, `rm` (and `rmdir`). Three levels and a boss:

| Level | Timer (Expert / Easy) | Prompts |
| --- | --- | --- |
| Front Door | 8 s / 14 s | "Type: `pwd`", then "bash: list files" |
| Folder Row | 6.7 s / 11.7 s | bash requests, then goals ("show every file here, hidden ones too, in long format") |
| Archive Alley | 5.3 s / 9.3 s | goals: rename, move, copy a folder, remove |
| The Runaway Log Blob (boss) | 4 s per command, 2 or 3 commands on one clock | goals and a first `&&` combination |

- **Easy** (the default): the timer is 1.75 times longer, on "Type:" prompts the command shows faintly behind your typing, and new command forms get a field guide card first. Misses, comebacks and the run review work the same in both modes.
- **Expert**: the short timer, no hints. The mode is kept in `localStorage`.
- **Power-ups** on the path: coffee (+3 s, `Alt+C`), Tab completion (`Tab` finishes the command name), man page (`Alt+M` shows the syntax pattern), sudo shield (when you miss the same enemy twice, it saves the level once).
- After a kill, one line explains the command. After a first miss, you see what happened, what your command printed, the syntax pattern and the man page line; after a second, the right answers and why.
- **Practice room**: every challenge with no timer, plus a free shell.
- **Settings**: mode, Low graphics (turns off the tilt-shift blur, shadows and bloom), theme (light is a late afternoon, dark is dusk), music and sound volume.
- Music and sound are made at run time with Web Audio; no audio files.

### Worlds 2 to 5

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

**World 5: Service Harbor.** Services and packages: `systemctl`, `dnf`, `rpm` and `sudo`. In the Red Hat edition the machine is RHEL 10, so `dnf` is DNF 4 with its output ("Dependencies resolved.", the transaction table, `Complete!`) and RHEL repositories; in the general edition it is Fedora 45 with DNF5. The commands you type are the same.

| Level | What it teaches |
| --- | --- |
| Lighthouse Watch | which services are running |
| Engine Room | start, stop and enable, with `sudo` |
| Cargo Docks | find, install and remove packages |
| The Fog Kraken (boss) | three rounds, several commands on one timer |

## Two editions

One source, two files, both from `npm run build`:

| File | Edition | Branding |
| --- | --- | --- |
| `command-quest.html` | Red Hat | the official Red Hat logo (title and world-clear cards), Red Hat Display, Text and Mono, a trademark line |
| `command-quest-open.html` | general | none: system fonts and the game's own wordmark |

World 5 differs too: the Red Hat edition plays it on RHEL 10 (DNF 4), the general edition on Fedora 45 (DNF5).

Everything Red Hat-specific lives in `src/brand.ts` behind a build-time flag (`EDITION=open vite build` for the general one), so the general file carries no logo or font bytes at all. `tests/editions-test.cjs` checks both files and what each shows, light and dark, on a phone and a desktop.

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
| `learning`, `learning-open` | following on-screen prompts alone does not clear a level (field guides included); the guide fits a phone, light and dark; the end screen after a loss teaches; a missed goal comes back; the objectives match this README; the learned log (`tests/learning-test.cjs`) |
| `worlds` | plays Worlds 2 to 5 start to finish with real key presses, with the review rounds, each world's cheat sheet, and the Expert final (`tests/worlds-test.cjs`) |
| `worlds-open` | the same in the general edition, Expert, dark (`tests/worlds-test.cjs`) |
| `editions` | the Red Hat and general editions: logo, fonts and trademark line only in the Red Hat one, light and dark, phone and desktop (`tests/editions-test.cjs`) |
| `sizes-light`, `sizes-dark` | 390×844 to 2560×1440, full graphics: layout, text size, touch targets, screenshots in `shots/` (`tests/sizes-test.cjs`) |

Set `CHROME_PATH` to run the browser checks in an installed Chrome instead of Playwright's Chromium.

CI runs every group on every pull request and every push to main: the build (with the unit tests), the unit and mutation tests against the runner's real bash and GNU tools, and each browser group as its own job in headless Chrome. CodeQL, a gitleaks secret scan and a dependency review run alongside, and an OWASP ZAP scan of the built game runs on pushes to main and weekly.

Hash options for checks: `#fast=1` (quick walks; cards wait for Enter), `#theme=light|dark`, `#q=low`, `#seed=N` (fixes the retry names and orders).

## How it is made

- TypeScript, Three.js, Vite and `vite-plugin-singlefile`, the same pipeline as Signed & Sealed.
- The Operator is an original sculpted, textured and rigged toy figure (`assets/operator.glb`, about 2 MB, made with Magnific from an original concept, `assets/operator-concept.png`). It is posed by hand every frame in `src/render/actors.ts` (walk, idle, cast, fall), and `src/render/glb.ts` reads it from bytes already in the page, so nothing is fetched. The enemies of every world, the folder-houses and the props are built in code from rounded primitives. All characters and art are original.
- `tools/postbuild.mjs` adds a hash-based Content Security Policy (`default-src 'none'`, `connect-src 'none'`) and fails the build if `fetch`, `XMLHttpRequest`, `WebSocket`, `sendBeacon` or `EventSource` appear, or any web URL other than a W3C namespace.
- Text reaches the page only through `textContent`.
- `docs/facts.md` lists every accepted command form with links to the man pages and manuals it was checked against; Worlds 2 to 5 have their own: [`facts-w2.md`](docs/facts-w2.md), [`facts-w3.md`](docs/facts-w3.md), [`facts-w4.md`](docs/facts-w4.md), [`facts-w5.md`](docs/facts-w5.md).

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
docs/                  facts files, the security review, the arcade card and screenshots
```

## Contribute

Small pull requests are easiest to review: one idea per pull request. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for the house rules: one offline file, every command fact checked against the man page or manual, a test for every change to the shell or the judge, original work only.

**Help wanted:**

- New levels and enemies for any world
- Commands the simulated shell gets wrong compared with real bash and coreutils
- Enemies, props and music, built in the same rounded-toy style
- Translations
- Accessibility and small-screen fixes

**Found a bug?** Open an issue with the world and level, the command you typed, what you expected and what happened, plus your browser and screen size. If the simulated shell disagrees with real bash, paste what real bash prints.

## Part of the Red Hat Arcade Remix

Command Quest is one of the games in the [Red Hat Arcade Remix](https://befields.github.io/arcade-remix/): free browser games about Red Hat and open source technology. Every game is one offline HTML file and open for contributions. The arcade's code is at [github.com/befields/arcade-remix](https://github.com/befields/arcade-remix).

## Licence

Apache License 2.0 (see `LICENSE`). It covers the code, the original art (the Operator model and its concept image, the enemies, the town, the icon), the music and the text. It does not cover the official Red Hat logo or the Red Hat fonts (SIL OFL 1.1) in the Red Hat edition; see [`NOTICE.md`](NOTICE.md) and [`licenses/`](licenses/). The bundled three.js library keeps its own MIT licence (Copyright © 2010-2026 three.js authors). To contribute, see [`CONTRIBUTING.md`](CONTRIBUTING.md).
