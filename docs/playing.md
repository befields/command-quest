# Playing Command Quest

The full rules and every world. The short version is in the [README](../README.md#how-to-play).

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

**Demo (attract mode).** Leave the title screen alone for 20 seconds and the game plays World 1 by itself, typing real answers at a person's pace, then goes back to the title. Any key, click, tap or gamepad button ends it at once (that press does nothing else). The demo saves nothing and is silent. With reduced motion turned on in your system it never starts by itself. For the arcade site and recordings, `command-quest.html?demo=1` starts it after about 2 seconds and loops it until the first input; add `&label=0` to hide the DEMO label.


After all five, the **Expert final** checks it: ten goals, two from each world, on Expert timers with no hints.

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

Each world has three levels and a boss, and the same rules as World 1 (timers, power-ups, Practice, Easy and Expert). Each also has its own facts file with every accepted command form and how it was checked against real Fedora 45: [World 2](facts-w2.md), [World 3](facts-w3.md), [World 4](facts-w4.md), [World 5](facts-w5.md).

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

## Where the facts come from

Every accepted command form is checked against the man pages and manuals and against real Fedora 45 (and World 5's package output in the Red Hat edition against DNF 4 on RHEL); see [`facts.md`](facts.md) and the per-world facts files: [World 2](facts-w2.md), [World 3](facts-w3.md), [World 4](facts-w4.md), [World 5](facts-w5.md).
