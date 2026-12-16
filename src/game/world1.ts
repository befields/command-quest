// World 1, "Shell Street": ls, cd, pwd, cat, cp, mv, mkdir, rm (and rmdir). Three levels and a boss.
// Every enemy is a challenge judged by src/shell/judge.ts. The state carries from enemy to enemy
// inside a level (the game continues from the result of the first accepted answer), and a death
// restarts the level from its starting files.

import type { FsSpec } from '../shell/fs.ts';
import type { Goal } from '../shell/judge.ts';

export type Tier = 1 | 2 | 3 | 4;
export type EnemyKind = 'echo' | 'fog' | 'letter' | 'signpost' | 'dust' | 'stair' | 'dotghost' | 'scroll' | 'fragile' | 'wraith' | 'root' | 'keyhole' | 'mimic' | 'mole' | 'drake' | 'hollow' | 'gremlin' | 'blobling' | 'logblob';
export type PowerKind = 'coffee' | 'tab' | 'man' | 'sudo';

export interface Challenge {
  id: string;
  tier: Tier;
  /** What the player reads. Tier 1: "Type: pwd". Tier 2: "bash: list files". Tier 3/4: the goal. */
  prompt: string;
  /** Accepted answers; the first is the reference the judge compares against. Others are examples shown after a death. */
  answers: string[];
  goal: Goal;
  /** Syntax pattern shown faintly in Easy mode and by the man page power-up. */
  pattern: string;
  /** One line shown after a kill. */
  explain: string;
  /** The man page NAME line(s) shown after a death. */
  man: string[];
  /** Command names this challenge uses (Tab completion, typing feedback). */
  commands: string[];
}

export interface Enemy {
  kind: EnemyKind;
  name: string;
  /** What real problem it stands for. */
  blurb: string;
  /** One challenge, or several in a row on one timer (the boss). */
  rounds: Challenge[][];
}

export interface Level {
  id: string;
  name: string;
  subtitle: string;
  /** Seconds per command in Expert; Easy multiplies by EASY_FACTOR. */
  seconds: number;
  fs: FsSpec;
  cwd: string;
  enemies: Enemy[];
  /** Power-ups lying on the path before enemy i. */
  pickups: { before: number; kind: PowerKind }[];
  boss?: boolean;
}

export const EASY_FACTOR = 1.75;
export const TIMER = { start: 8, floor: 4 };

export const MAN: Record<string, string> = {
  ls: 'ls - list directory contents',
  cd: 'cd (bash builtin, from help cd) - Change the shell working directory.',
  pwd: 'pwd - print name of current/working directory',
  cat: 'cat - concatenate files and print on the standard output',
  cp: 'cp - copy files and directories',
  mv: 'mv - move (rename) files',
  mkdir: 'mkdir - make directories',
  rm: 'rm - remove files or directories',
  rmdir: 'rmdir - remove empty directories',
};

const NOTES = 'Shell Street notes\n- the mail comes at four\n- water the folder-house plants\n- the spare key is not under the mat\n';
const HOME_FS: FsSpec = {
  '/etc/hostname': 'shell-street\n',
  '/tmp': null,
  '/var/log/app.log': 'INFO started\nWARN disk 91% full\nWARN disk 97% full\nERROR no space left on device\n',
  '/home/op/.profile': 'export EDITOR=nano\n',
  '/home/op/.secret': 'The fedora is red because the Operator got there first.\n',
  '/home/op/notes.txt': NOTES,
  '/home/op/todo.txt': '1. learn ls\n2. learn cd\n3. beat the Log Blob\n',
  '/home/op/docs/readme.md': '# Docs\nEverything about Shell Street.\n',
  '/home/op/docs/plan.txt': 'Walk the street. Fix what breaks.\n',
  '/home/op/photos/cat.png': 'PNG cat',
  '/home/op/photos/sunset.png': 'PNG sunset over the folder-houses',
  '/home/op/projects/site/index.html': '<h1>Shell Street</h1>\n',
};

const ch = (c: Omit<Challenge, 'man' | 'commands'> & { commands?: string[] }): Challenge => {
  const commands = c.commands ?? [...new Set(c.answers[0].split(/\s*(?:&&|;|\|\|)\s*/).map((s) => s.trim().split(/\s+/)[0]))];
  return { ...c, commands, man: commands.map((k) => MAN[k]).filter(Boolean) };
};

const LEVEL1: Level = {
  id: 'w1-l1', name: 'Front Door', subtitle: 'Where am I? What is here?', seconds: 8,
  fs: HOME_FS, cwd: '/home/op',
  pickups: [{ before: 2, kind: 'coffee' }, { before: 4, kind: 'tab' }],
  enemies: [
    { kind: 'echo', name: 'Lost Echo', blurb: 'A wisp that forgot which folder it is in.', rounds: [[ch({ id: 'pwd', tier: 1, prompt: 'Type: pwd', answers: ['pwd', 'pwd -L', 'pwd -P'], goal: { output: 'where' }, pattern: 'pwd', explain: 'pwd prints the working directory: the folder your shell is in right now.' })]] },
    { kind: 'fog', name: 'Fog Sprite', blurb: 'It hides the street so you can\'t see your files.', rounds: [[ch({ id: 'ls', tier: 1, prompt: 'Type: ls', answers: ['ls', 'ls .', 'ls -1'], goal: { output: 'list' }, pattern: 'ls', explain: 'ls lists what is in a folder; with no name, the folder you are in.' })]] },
    { kind: 'letter', name: 'Sealed Letter', blurb: 'A note nobody has read.', rounds: [[ch({ id: 'cat-notes', tier: 1, prompt: 'Type: cat notes.txt', answers: ['cat notes.txt', 'cat ./notes.txt', 'cat ~/notes.txt', 'cat -n notes.txt'], goal: { output: 'show' }, pattern: 'cat <file>', explain: 'cat prints a file\'s contents to the screen (its name comes from "concatenate").' })]] },
    { kind: 'signpost', name: 'Wandering Signpost', blurb: 'Points everywhere except where you need to go.', rounds: [[ch({ id: 'cd-docs', tier: 1, prompt: 'Type: cd docs', answers: ['cd docs', 'cd docs/', 'cd ./docs', 'cd ~/docs', 'cd /home/op/docs'], goal: { output: 'none' }, pattern: 'cd <folder>', explain: 'cd changes your working directory; every relative path now starts from docs.' })]] },
    { kind: 'dust', name: 'Dust Bunny', blurb: 'Gathers in folders nobody looks inside.', rounds: [[ch({ id: 'ls-docs', tier: 2, prompt: 'bash: list files', answers: ['ls', 'ls .', 'ls -l', 'ls /home/op/docs'], goal: { output: 'list' }, pattern: 'ls', explain: 'You are in docs now, so a plain ls lists docs.' })]] },
    { kind: 'stair', name: 'Stair Gremlin', blurb: 'Hides the way back up.', rounds: [[ch({ id: 'cd-up', tier: 2, prompt: 'bash: go up one folder', answers: ['cd ..', 'cd ../', 'cd ~', 'cd', 'cd /home/op', 'cd -'], goal: { output: 'none' }, pattern: 'cd ..', explain: '.. always means the parent folder, the one above where you are.' })]] },
  ],
};

const LEVEL2: Level = {
  id: 'w1-l2', name: 'Folder Row', subtitle: 'Hidden things and safe copies', seconds: 6.7,
  fs: HOME_FS, cwd: '/home/op',
  pickups: [{ before: 1, kind: 'man' }, { before: 3, kind: 'sudo' }, { before: 5, kind: 'coffee' }],
  enemies: [
    { kind: 'dotghost', name: 'Dot Ghost', blurb: 'Files whose names start with a dot hide from a plain ls.', rounds: [[ch({ id: 'ls-a', tier: 2, prompt: 'bash: show hidden files', answers: ['ls -a', 'ls -A', 'ls --all', 'ls --almost-all', 'ls -la'], goal: { output: 'list' }, pattern: 'ls -a', explain: 'ls -a (all) also shows names that start with a dot, plus . and .. ; ls -A skips those two.' })]] },
    { kind: 'scroll', name: 'Homeless Scroll', blurb: 'Papers with no folder to live in.', rounds: [[ch({ id: 'mkdir-backup', tier: 2, prompt: 'bash: make a folder named backup', answers: ['mkdir backup', 'mkdir ./backup', 'mkdir -p backup', 'mkdir ~/backup'], goal: { output: 'none' }, pattern: 'mkdir <name>', explain: 'mkdir makes a new, empty directory.' })]] },
    { kind: 'fragile', name: 'Fragile Note', blurb: 'One spilled coffee from gone forever.', rounds: [[ch({ id: 'cp-backup', tier: 2, prompt: 'bash: copy notes.txt into backup', answers: ['cp notes.txt backup/', 'cp notes.txt backup', 'cp ./notes.txt ./backup/', 'cp notes.txt backup/notes.txt', 'cp -t backup notes.txt'], goal: { output: 'none' }, pattern: 'cp <file> <dest>', explain: 'cp copies; when the destination is a folder, the copy keeps its name inside it.' })]] },
    { kind: 'wraith', name: 'Permission Wraith', blurb: 'Lurks in the details a short listing never shows.', rounds: [[ch({ id: 'ls-la', tier: 3, prompt: 'Show every file here, hidden ones too, in long format', answers: ['ls -la', 'ls -al', 'ls -l -a', 'ls -lA', 'ls --all -l', 'ls -lah'], goal: { output: 'list', long: true }, pattern: 'ls -l -a', explain: '-l is long format (permissions, owner, size, date); -a adds hidden files. Short options combine: -la.' })]] },
    { kind: 'root', name: 'Tangle Root', blurb: 'Needs a whole path of folders that don\'t exist yet.', rounds: [[ch({ id: 'mkdir-p', tier: 3, prompt: 'Make the folder archive/2026/dec, with its parents, in one command', answers: ['mkdir -p archive/2026/dec', 'mkdir --parents archive/2026/dec', 'mkdir -p ./archive/2026/dec/', 'mkdir -pv archive/2026/dec'], goal: { output: 'none' }, pattern: 'mkdir -p <path>', explain: 'mkdir -p (parents) makes every missing folder on the way, and doesn\'t complain if it exists.' })]] },
    { kind: 'keyhole', name: 'Peeking Keyhole', blurb: 'Guards a hidden file.', rounds: [[ch({ id: 'cat-secret', tier: 3, prompt: 'Read the hidden file .secret', answers: ['cat .secret', 'cat ./.secret', 'cat ~/.secret', 'cat /home/op/.secret'], goal: { output: 'show' }, pattern: 'cat <file>', explain: 'A hidden file is an ordinary file whose name starts with a dot; cat reads it like any other.' })]] },
  ],
};

const LEVEL3: Level = {
  id: 'w1-l3', name: 'Archive Alley', subtitle: 'Move it, copy it, clear it', seconds: 5.3,
  fs: { ...HOME_FS, '/home/op/old': null, '/home/op/temp.txt': 'scratch\n' }, cwd: '/home/op',
  pickups: [{ before: 0, kind: 'man' }, { before: 2, kind: 'coffee' }, { before: 4, kind: 'sudo' }],
  enemies: [
    { kind: 'mimic', name: 'Name Tag Mimic', blurb: 'Swapped the labels around.', rounds: [[ch({ id: 'mv-rename', tier: 3, prompt: 'Rename todo.txt to done.txt', answers: ['mv todo.txt done.txt', 'mv ./todo.txt ./done.txt', 'mv -v todo.txt done.txt', 'mv ~/todo.txt ~/done.txt'], goal: { output: 'none' }, pattern: 'mv <old> <new>', explain: 'mv renames when the destination is a new name in the same folder.' })]] },
    { kind: 'mole', name: 'Misfiled Mole', blurb: 'Digs files into the wrong folder.', rounds: [[ch({ id: 'mv-into', tier: 3, prompt: 'Move photos/sunset.png into docs', answers: ['mv photos/sunset.png docs/', 'mv photos/sunset.png docs', 'mv photos/sunset.png docs/sunset.png', 'mv -t docs photos/sunset.png'], goal: { output: 'none' }, pattern: 'mv <file> <folder>', explain: 'mv into a folder moves the file there and keeps its name; the original is gone.' })]] },
    { kind: 'drake', name: 'Duplicate Drake', blurb: 'Breathes on folders that have no copy.', rounds: [[ch({ id: 'cp-r', tier: 3, prompt: 'Copy the whole docs folder into /tmp', answers: ['cp -r docs /tmp', 'cp -r docs /tmp/', 'cp -R docs /tmp', 'cp --recursive docs/ /tmp/', 'cp -a docs /tmp'], goal: { output: 'none' }, pattern: 'cp -r <folder> <dest>', explain: 'cp needs -r (recursive) to copy a folder and everything in it.' })]] },
    { kind: 'hollow', name: 'Hollow Shell', blurb: 'An empty folder taking up a name.', rounds: [[ch({ id: 'rmdir', tier: 3, prompt: 'Remove the empty folder old', answers: ['rmdir old', 'rm -d old', 'rm -r old', 'rm -rf old', 'rmdir old/'], goal: { output: 'none' }, pattern: 'rmdir <folder>', explain: 'rmdir removes an empty folder and refuses if anything is inside, which makes it the safe choice.' })]] },
    { kind: 'gremlin', name: 'Temp Gremlin', blurb: 'Leaves scratch files everywhere.', rounds: [[ch({ id: 'rm-file', tier: 3, prompt: 'Delete temp.txt', answers: ['rm temp.txt', 'rm ./temp.txt', 'rm -f temp.txt', 'rm -v temp.txt'], goal: { output: 'none' }, pattern: 'rm <file>', explain: 'rm deletes for good: there is no trash can on the command line.' })]] },
    { kind: 'blobling', name: 'Blobling', blurb: 'A small piece of something big in the logs.', rounds: [[ch({ id: 'ls-l-log', tier: 3, prompt: 'List /var/log in long format', answers: ['ls -l /var/log', 'ls -l /var/log/', 'ls -lh /var/log', 'cd /var/log && ls -l'], goal: { output: 'list', long: true }, pattern: 'ls -l <folder>', explain: 'Give ls a folder name to list somewhere else without moving there.' })]] },
  ],
};

const BOSS: Level = {
  id: 'w1-boss', name: 'The Runaway Log Blob', subtitle: 'Boss: two rounds, several commands on one timer', seconds: 4, boss: true,
  fs: { ...HOME_FS, '/home/op/junk/a.tmp': 'x', '/home/op/junk/b.tmp': 'y', '/home/op/junk/more/c.tmp': 'z' }, cwd: '/home/op',
  pickups: [{ before: 0, kind: 'coffee' }],
  enemies: [
    {
      kind: 'logblob', name: 'The Runaway Log Blob', blurb: 'A log file that grew until the disk was full.',
      rounds: [
        [
          ch({ id: 'boss-mkdir', tier: 3, prompt: 'Make a folder named archive', answers: ['mkdir archive', 'mkdir -p archive', 'mkdir ./archive'], goal: { output: 'none' }, pattern: 'mkdir <name>', explain: 'A place to put the blob.' }),
          ch({ id: 'boss-mv', tier: 3, prompt: 'Move /var/log/app.log into archive', answers: ['mv /var/log/app.log archive/', 'mv /var/log/app.log archive', 'mv /var/log/app.log ~/archive/', 'mv -t archive /var/log/app.log'], goal: { output: 'none' }, pattern: 'mv <file> <folder>', explain: 'An absolute path (starting with /) works from anywhere.' }),
        ],
        [
          ch({ id: 'boss-rm-r', tier: 3, prompt: 'Remove the folder junk and everything in it', answers: ['rm -r junk', 'rm -rf junk', 'rm -R junk', 'rm --recursive junk/'], goal: { output: 'none' }, pattern: 'rm -r <folder>', explain: 'rm -r removes a folder and everything inside it. Read it twice before you press Enter.' }),
          ch({ id: 'boss-cp', tier: 3, prompt: 'Copy notes.txt into /tmp', answers: ['cp notes.txt /tmp', 'cp notes.txt /tmp/', 'cp ./notes.txt /tmp/', 'cp notes.txt /tmp/notes.txt'], goal: { output: 'none' }, pattern: 'cp <file> <dest>', explain: 'A copy in /tmp, just in case.' }),
          ch({ id: 'boss-combo', tier: 4, prompt: 'Go into archive and list it, in one line', answers: ['cd archive && ls', 'cd archive; ls', 'cd archive/ && ls -l', 'cd ~/archive && ls -a'], goal: { output: 'list' }, pattern: '<command> && <command>', explain: '&& runs the second command only if the first succeeded (exit 0). That is World 2\'s big idea.' }),
        ],
      ],
    },
  ],
};

export const WORLD1 = { id: 'w1', name: 'Shell Street', levels: [LEVEL1, LEVEL2, LEVEL3, BOSS] };

/** Seconds on the clock for one round. */
export function roundSeconds(level: Level, commands: number, easy: boolean): number {
  const base = Math.max(TIMER.floor, level.seconds) * commands;
  return Math.round((easy ? base * EASY_FACTOR : base) * 10) / 10;
}

/** Practice room list: every challenge with its level, enemy and position. */
export function allChallenges(): { level: Level; enemy: number; round: number; index: number; c: Challenge }[] {
  const out: { level: Level; enemy: number; round: number; index: number; c: Challenge }[] = [];
  for (const level of WORLD1.levels) level.enemies.forEach((e, ei) => e.rounds.forEach((r, ri) => r.forEach((c, ci) => out.push({ level, enemy: ei, round: ri, index: ci, c }))));
  return out;
}
