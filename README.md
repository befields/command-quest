<div align="center">

<img src="docs/screenshots/title.webp" alt="Command Quest title screen in the Red Hat edition: the Red Hat logo and the command quest wordmark over the toy town of Shell Street, the five worlds with only Shell Street open, Easy and Expert, the Play Shell Street button, what you'll learn in Shell Street, its levels, and the Practice room, What you've learned, How to play and Settings buttons" width="800">

# Command Quest

**A 3D typing adventure: beat each enemy by typing a real Linux command before the clock runs out.**

[![Play in your browser](https://img.shields.io/badge/play-in_your_browser-2f6fd6)](https://befields.github.io/arcade-remix/#play=command-quest)
[![Licence: Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-blue)](LICENSE)
[![One HTML file](https://img.shields.io/badge/one-HTML_file-555)](#run-build-test)
[![Works offline](https://img.shields.io/badge/works-offline-2e7d32)](docs/security.md)

### [▶ Play now](https://befields.github.io/arcade-remix/#play=command-quest)

</div>

## What it is

The Operator, a big-headed toy hero in a red fedora, walks five little worlds from Shell Street to Service Harbor. Enemies step out, and you type the command that beats them. Your answer runs in a small simulated Linux, so `ls -a`, `ls -la` and `ls --all` all win: it's the result that counts, not the spelling.

## What you'll learn

- Files and folders: where you are, what's there, and how to move, copy and remove things.
- Pipes and text: `grep`, `sort`, `uniq`, `wc`, `head`, `tail`, `cut`, `|`, `>` and `tee`.
- Users and permissions: `chmod`, `chown` and using `sudo` carefully.
- Finding things with `find` and `grep -r`.
- Services and packages with `systemctl`, `dnf` and `rpm`.

<details>
<summary>Every world's objectives, as the game shows them</summary>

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

</details>

Every accepted command form is checked against the man pages and real Fedora 45: [`docs/facts.md`](docs/facts.md).

## How to play

| Do this | Keyboard | Touch |
| --- | --- | --- |
| Run a command | Type it, then `Enter` | Tap the terminal and type |
| Tab completion power-up | `Tab` | Power-up button, top right |
| Coffee (+3 s) / man page power-ups | `Alt+C` / `Alt+M` | Power-up buttons, top right |
| Command history | `Up` / `Down` | |
| Pause | `Esc` | Pause button, top right |

**The goal:** clear each world's three levels and its boss. A miss stops the clock and shows what happened; a second miss shows the right answer and restarts the level with new file names. **Modes:** *Easy* gives longer timers and a field guide card for each new command, *Expert* has short timers and no hints, and the **Expert final** mixes all five worlds. Every rule and level: [`docs/playing.md`](docs/playing.md).

**Demo:** leave the title alone for 20 seconds and the game plays World 1 by itself for about 40 seconds, reading each goal and typing the standard answer at human speed, then the title comes back. Any key, click, tap or gamepad button ends it (that press does nothing else). It saves nothing, makes no sound, and never starts by itself with reduced motion on (your system's setting, or Pause motion). `command-quest.html?demo=1` starts it after about 2 seconds and loops it; `&label=0` hides the DEMO label.

## Screenshots

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/screenshots/gameplay.webp" alt="Shell Street's first level: the Operator on the winding path faces the Fog Sprite, and the terminal at the bottom asks 'Type: ls' with the clock running and the output of pwd above the prompt"><br><sub>Type the command, beat the enemy</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/learning.webp" alt="A field guide card while the clock waits: the goal 'go up one folder' and five related forms of cd and ls, each with one line on what it does"><br><sub>A field guide card for every new command</sub></td>
    <td align="center" width="33%"><img src="docs/screenshots/results.webp" alt="The run review: five commands beaten and one missed, what you can now do, the missed goal with the right answer cd .. and why, and where to go deeper"><br><sub>The run review: what you can now do</sub></td>
  </tr>
</table>

## Editions

The Red Hat edition (`command-quest.html`) shows the official Red Hat logo and fonts and plays World 5 on RHEL 10; the general edition (`command-quest-open.html`) has no logo and plays World 5 on Fedora 45.

## Run, build, test

The built files aren't committed: build them, then open `command-quest.html` in a browser. No server, no network.

```bash
npm ci
npm run build          # unit tests, type-check, then both editions
npm run build:fast     # type-check and both editions, no unit tests
npm test               # every test group
node tests/run-all.cjs unit mutation offline   # some groups
tools/install-linux.sh # add it to the Linux app launcher
```

Test groups, how it's made and the repo layout: [`docs/development.md`](docs/development.md). To help, read [`CONTRIBUTING.md`](CONTRIBUTING.md); to report a security problem, see [`SECURITY.md`](SECURITY.md).

## Part of the Arcade Remix

One of the games in the [Red Hat Arcade Remix](https://befields.github.io/arcade-remix/): small open source games about Red Hat and open source tech that you play in the browser.

## Credits and license

Created by Benny Fields, with the help of AI tools.

Apache License 2.0 (see [`LICENSE`](LICENSE)) for the code, the original art (the Operator model and its concept image, the enemies, the town, the icon), the music and the text. These keep their own terms (details in [`NOTICE.md`](NOTICE.md)):

- the official Red Hat logo (a Red Hat trademark), in the Red Hat edition only;
- the Red Hat Display, Text and Mono fonts (SIL Open Font License 1.1, see [`licenses/`](licenses/));
- [three.js](https://threejs.org/), bundled into the game (MIT licence, Copyright © 2010-2026 three.js authors).
