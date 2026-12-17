// World 1, "Shell Street": ls, cd, pwd, cat, cp, mv, mkdir, rm (and rmdir). Three levels and a boss.
// Every enemy is a challenge judged by src/shell/judge.ts. The state carries from enemy to enemy
// inside a level (the game continues from the result of the first accepted answer), and a death
// restarts the level from its starting files.

import type { FsSpec } from '../shell/fs.ts';
import { challengeMaker, type Level, type WorldDef } from './types.ts';
export { EASY_FACTOR, TIMER, roundSeconds, type Challenge, type Enemy, type Level, type Tier, type EnemyKind, type PowerKind } from './types.ts';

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

const ch = challengeMaker(MAN);

const LEVEL1: Level = {
  id: 'w1-l1', name: 'Front Door', subtitle: 'Where am I? What is here?', seconds: 8,
  fs: HOME_FS, cwd: '/home/op',
  pickups: [{ before: 2, kind: 'coffee' }, { before: 4, kind: 'tab' }],
  vary: { 'notes.txt': ['notes.txt', 'memo.txt', 'list.txt'], projects: ['projects', 'work', 'code'], site: ['site', 'blog', 'shop'] },
  shuffle: [[0, 1, 2]],
  enemies: [
    { kind: 'echo', name: 'Lost Echo', blurb: 'A wisp that forgot which folder it is in.', rounds: [[ch({ id: 'pwd', tier: 1, prompt: 'Type: pwd', answers: ['pwd', 'pwd -L', 'pwd -P'], goal: { output: 'where' }, pattern: 'pwd', explain: 'pwd prints the working directory: the folder your shell is in right now.' })]] },
    { kind: 'fog', name: 'Fog Sprite', blurb: 'It hides the street so you can\'t see your files.', rounds: [[ch({ id: 'ls', tier: 1, prompt: 'Type: ls', answers: ['ls', 'ls .', 'ls -1'], goal: { output: 'list' }, pattern: 'ls', explain: 'ls lists what is in a folder; with no name, the folder you are in.' })]] },
    { kind: 'letter', name: 'Sealed Letter', blurb: 'A note nobody has read.', rounds: [[ch({ id: 'cat-notes', tier: 1, prompt: 'Type: cat notes.txt', answers: ['cat notes.txt', 'cat ./notes.txt', 'cat ~/notes.txt', 'cat -n notes.txt'], goal: { output: 'show' }, pattern: 'cat <file>', explain: 'cat prints a file\'s contents to the screen (its name comes from "concatenate").' })]] },
    { kind: 'signpost', name: 'Wandering Signpost', blurb: 'Points everywhere except where you need to go.', rounds: [[ch({ id: 'cd-docs', tier: 1, prompt: 'Type: cd projects/site', answers: ['cd projects/site', 'cd projects/site/', 'cd ./projects/site', 'cd ~/projects/site', 'cd /home/op/projects/site'], goal: { output: 'none' }, pattern: 'cd <folder>', explain: 'cd changes your working directory; every relative path now starts from projects/site.' })]] },
    { kind: 'dust', name: 'Dust Bunny', blurb: 'Gathers in folders nobody looks inside.', rounds: [[ch({ id: 'ls-docs', tier: 2, prompt: 'bash: list files', answers: ['ls', 'ls .', 'ls -l', 'ls /home/op/projects/site'], goal: { output: 'list' }, pattern: 'ls', explain: 'You are in projects/site now, so a plain ls lists that folder.' })]] },
    { kind: 'stair', name: 'Stair Gremlin', blurb: 'Hides the way back up.', rounds: [[ch({ id: 'cd-up', tier: 2, prompt: 'bash: go up one folder', answers: ['cd ..', 'cd ../', 'cd /home/op/projects', 'cd ~/projects'], goal: { output: 'none' }, pattern: 'cd ..', explain: '.. always means the parent folder, the one above where you are. cd ~ would go home instead, and cd - back to where you were before.' })]] },
  ],
};

const LEVEL2: Level = {
  id: 'w1-l2', name: 'Folder Row', subtitle: 'Hidden things and safe copies', seconds: 6.7,
  fs: HOME_FS, cwd: '/home/op',
  pickups: [{ before: 1, kind: 'man' }, { before: 3, kind: 'sudo' }, { before: 5, kind: 'coffee' }],
  vary: { backup: ['backup', 'spare', 'safe'], 'notes.txt': ['notes.txt', 'memo.txt', 'list.txt'], archive: ['archive', 'attic', 'vault'], '2026': ['2026', '2025', '2027'], dec: ['dec', 'jun', 'mar'], '.secret': ['.secret', '.hidden', '.stash'] },
  shuffle: [[0, 1], [3, 4, 5]],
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
  vary: { 'todo.txt': ['todo.txt', 'tasks.txt', 'chores.txt'], 'done.txt': ['done.txt', 'finished.txt', 'closed.txt'], 'sunset.png': ['sunset.png', 'beach.png', 'hills.png'], photos: ['photos', 'pictures', 'images'], old: ['old', 'empty', 'unused'], 'temp.txt': ['temp.txt', 'draft.txt', 'junk.txt'] },
  shuffle: [[0, 1, 2, 3, 4, 5]],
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
  vary: { junk: ['junk', 'clutter', 'leftovers'], archive: ['archive', 'attic', 'vault'], 'app.log': ['app.log', 'web.log', 'sync.log'], 'notes.txt': ['notes.txt', 'memo.txt', 'list.txt'] },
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
          ch({ id: 'boss-combo', tier: 4, prompt: 'Go into archive and list it, in one line', answers: ['cd archive && ls', 'cd archive; ls', 'cd archive/ && ls -l', 'cd ~/archive && ls -a'], goal: { output: 'list' }, pattern: '<command> && <command>', explain: '&& runs the second command only if the first succeeded (exit 0). Next, in Pipe Works: | hands one command\'s output to the next.' }),
        ],
      ],
    },
  ],
};

export const WORLD1: WorldDef = {
  n: 1, id: 'w1', name: 'Shell Street', skill: 'files and folders: pwd, ls, cd, cat, cp, mv, mkdir, rm',
  tagline: 'Find your way around files and folders.',
  levels: [LEVEL1, LEVEL2, LEVEL3, BOSS], man: MAN,
  learn: ['Find out where you are and what is there: pwd, ls, ls -a, ls -l', 'Move around with cd, using .., ~ and full paths', 'Make, copy, move and remove files and folders: mkdir -p, cp -r, mv, rm, rmdir'],
  canNow: [
    { cmds: ['pwd', 'ls', 'cd'], text: 'find out where you are, see what is there (hidden files too, with ls -a) and move around with cd' },
    { cmds: ['cat', 'mkdir', 'cp'], text: 'read a file, make folders (with their parents, mkdir -p) and keep a safe copy with cp' },
    { cmds: ['mv', 'rm', 'rmdir'], text: 'rename, move and remove files, knowing rm has no undo' },
  ],
  cheat: [
    ['pwd', 'print the folder you are in'],
    ['ls -la', 'list everything here, hidden files too, in long format'],
    ['cd <folder> · cd .. · cd ~', 'go into a folder · up one · home'],
    ['cat <file>', 'print a file'],
    ['mkdir -p <a/b/c>', 'make a folder and any missing parents'],
    ['cp <file> <dest> · cp -r <folder> <dest>', 'copy a file · copy a folder and what is inside'],
    ['mv <old> <new>', 'rename, or move into a folder'],
    ['rm <file> · rmdir <folder> · rm -r <folder>', 'delete a file · an empty folder · a folder and everything in it'],
    ['<cmd> && <cmd>', 'run the second only if the first succeeded'],
  ],
  clear: { title: '0. Shell Street is tidy.', text: 'The Runaway Log Blob is archived. You used ls, cd, pwd, cat, cp, mv, mkdir and rm, and chained two commands with &&.' },
  free: { hint: 'Try anything: `ls -la`, `cd docs`, `cat notes.txt`, `mkdir`, `cp`, `mv`, `rm`…', note: 'A fresh copy of Shell Street\'s files. Pick a challenge on the left any time.' },
};
