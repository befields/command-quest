// World 4, "Seeker's Woods": finding files with find and the lines inside them with grep -r.
// Three levels and a boss. Level 1 finds by name and type, Level 2 narrows the search (size,
// emptiness, owner, permissions, depth, not and or), Level 3 searches inside files and acts on what
// find found. Real find and grep -r print in the order the filesystem hands out names, so every
// listing answer is judged by its lines in any order ('lines'); a count is judged by its number.

import type { FsSpec } from '../shell/fs.ts';
import { challengeMaker, type Level, type WorldDef } from './types.ts';

export const MAN: Record<string, string> = {
  find: 'find - search for files in a directory hierarchy',
  grep: 'grep - print lines that match patterns',
  wc: 'wc - print newline, word, and byte counts for each file',
  rm: 'rm - remove files or directories',
};

const W = '/home/op/woods';
const NOTES = "Seeker's notes\nTODO: oil the lanterns\nThe fox den is past the third stump.\nTODO: count the owls\nA Fox was seen near camp.\n";
const WOODS: FsSpec = {
  '/etc/hostname': { content: 'seekers-woods\n', owner: 'root' },
  '/home/op/.bashrc': '# .bashrc\n',
  [`${W}/trail/map.txt`]: 'Trail map\n- north: the lookout\n- east: the old cabin\n- south: the old port road\n- follow the lanterns\n',
  [`${W}/trail/notes.txt`]: NOTES,
  [`${W}/trail/signs.log`]: 'fork left\nfork right\n',
  [`${W}/camp/fire.log`]: 'lit at dusk\nembers at midnight\n',
  [`${W}/camp/supplies.txt`]: 'rope\nlantern oil\nbiscuits\n',
  [`${W}/camp/kettle.txt`]: '',
  [`${W}/camp/tent`]: null,
  [`${W}/photos/Owl.JPG`]: 'JPEG owl\n',
  [`${W}/photos/fox.jpg`]: `JPEG ${'fox '.repeat(800)}\n`,
  [`${W}/photos/moth.Jpg`]: 'JPEG moth\n',
  [`${W}/photos/readme.md`]: '# Photos\nTaken on the night walk.\n',
  [`${W}/cabin/ranger.conf`]: '# ranger station\nname = lookout\nport = 8080\n',
  [`${W}/cabin/radio.conf`]: 'channel = 3\nport = 9090\nserver = radio.example.com\n',
  [`${W}/cabin/lantern.conf`]: 'color = amber\nbrightness = 7\n',
  [`${W}/lookout/telescope.log`]: 'stars: 4012\nowls: 3\n',
  [`${W}/lookout/logbook.txt`]: 'owl count: 3\n'.repeat(250),
};

const ch = challengeMaker(MAN);

const LEVEL1: Level = {
  id: 'w4-l1', name: 'Mossy Gate', subtitle: 'Find it by name, find it by type', seconds: 9,
  vary: { 'map.txt': ['map.txt', 'chart.txt', 'route.txt'], 'supplies.txt': ['supplies.txt', 'rations.txt', 'gear.txt'], camp: ['camp', 'base', 'den'] }, shuffle: [[1, 2, 3], [4, 5]],
  fs: WOODS, cwd: W,
  pickups: [{ before: 2, kind: 'coffee' }, { before: 4, kind: 'tab' }],
  enemies: [
    { kind: 'w4moth', name: 'Hiding Moth', blurb: 'Folds its wings and hides among a thousand files.', rounds: [[ch({ id: 'w4-name-log', tier: 1, prompt: "Type: find . -name '*.log'", answers: ["find . -name '*.log'", "find -name '*.log'", 'find . -name "*.log"', 'find . -name \\*.log'], goal: { output: 'text', match: 'lines' }, pattern: "find <where> -name '<pattern>'", explain: 'find walks every folder under the start (. is here) and prints each path whose name matches. Quote the pattern so the shell leaves the * for find.' })]] },
    { kind: 'w4sprite', name: 'Lost-File Sprite', blurb: 'Carries the trail map and forgot where it put it down.', rounds: [[ch({ id: 'w4-name-map', tier: 2, prompt: 'find: look for map.txt anywhere below here', answers: ['find . -name map.txt', 'find -name map.txt', "find . -name 'map.txt'", 'find . -type f -name map.txt'], goal: { output: 'text', match: 'lines' }, pattern: 'find . -name <name>', explain: '-name with a plain name finds that exact name, however deep it is buried.' })]] },
    { kind: 'w4owl', name: 'Mixed-Case Owl', blurb: 'Hoots in UPPER case, lower case and everything between.', rounds: [[ch({ id: 'w4-iname', tier: 2, prompt: 'find: every .jpg photo, whatever the case of its letters', answers: ["find . -iname '*.jpg'", "find -iname '*.jpg'", "find . -iname '*.JPG'", 'find . -iname "*.jpg"'], goal: { output: 'text', match: 'lines' }, pattern: "find . -iname '<pattern>'", explain: '-iname is -name that ignores case: it finds Owl.JPG, fox.jpg and moth.Jpg.' })]] },
    { kind: 'w4nest', name: 'Nest Keeper', blurb: 'Counts nests, never eggs.', rounds: [[ch({ id: 'w4-type-d', tier: 2, prompt: 'find: only the folders below here', answers: ['find . -type d', 'find -type d', 'find . -type d -print', "find . -type 'd'"], goal: { output: 'text', match: 'lines' }, pattern: 'find . -type d', explain: '-type d keeps directories only (and . itself is one). -type f keeps regular files.' })]] },
    { kind: 'w4stump', name: 'Stump Gnome', blurb: 'Hides papers in its hollow and folders behind them.', rounds: [[ch({ id: 'w4-type-f', tier: 3, prompt: 'List every regular file inside camp, not the folders', answers: ['find camp -type f', 'find camp/ -type f', 'find camp -type f -print', "find camp -type f -name '*'"], goal: { output: 'text', match: 'lines' }, pattern: 'find <folder> -type f', explain: 'The first argument is where find starts, and every path it prints begins with that start: camp/…' })]] },
    { kind: 'w4compass', name: 'Spinning Compass', blurb: 'Its needle points every way except home.', rounds: [[ch({ id: 'w4-start-abs', tier: 3, prompt: 'Find supplies.txt, searching your whole home folder from its full path', answers: ['find /home/op -name supplies.txt', 'find ~ -name supplies.txt', 'find $HOME -name supplies.txt', 'find ~ -type f -name supplies.txt'], goal: { output: 'text', match: 'lines' }, pattern: 'find <start> -name <name>', explain: 'Start from an absolute path (or ~) and find prints absolute paths, so you know exactly where the file lives.' })]] },
  ],
};

const LEVEL2: Level = {
  id: 'w4-l2', name: 'Thicket', subtitle: 'Narrow the search', seconds: 7.5,
  vary: { camp: ['camp', 'base', 'den'] }, shuffle: [[1, 2, 3, 4], [5, 6]],
  fs: {
    ...WOODS,
    [`${W}/camp/shared.txt`]: { content: 'anyone may write here\n', mode: 0o666 },
    [`${W}/camp/stars.png`]: 'PNG stars\n',
    [`${W}/trail/guestbook.txt`]: { content: 'Sign in, seeker!\n', mode: 0o666 },
    [`${W}/cabin/generator.log`]: { content: 'fuel low\n', owner: 'deploy' },
    [`${W}/lookout/beacon.sh`]: { content: 'echo beacon on\n', mode: 0o755, owner: 'deploy' },
  },
  cwd: W,
  pickups: [{ before: 1, kind: 'man' }, { before: 3, kind: 'sudo' }, { before: 5, kind: 'coffee' }],
  enemies: [
    { kind: 'w4shell', name: 'Empty Snail Shell', blurb: 'Nobody home. Nobody ever was.', rounds: [[ch({ id: 'w4-empty', tier: 2, prompt: 'find: empty files and empty folders below here', answers: ['find . -empty', 'find -empty', 'find . -empty -print'], goal: { output: 'text', match: 'lines' }, pattern: 'find . -empty', explain: '-empty matches files with no bytes and folders with nothing inside.' })]] },
    { kind: 'w4toad', name: 'Bloat Toad', blurb: 'Swallows disk space and croaks about it.', rounds: [[ch({ id: 'w4-size', tier: 3, prompt: 'Find the files (not folders) bigger than 2 KiB', answers: ['find . -type f -size +2k', 'find . -size +2k -type f', 'find -type f -size +2k', 'find . -type f -size +2048c'], goal: { output: 'text', match: 'lines' }, pattern: 'find . -type f -size +<n>k', explain: '-size +2k means more than 2 KiB (k is 1024 bytes, c is single bytes; + is more, - is less). Folders have a size too, so add -type f.' })]] },
    { kind: 'w4badge', name: 'Badge Beetle', blurb: 'Wears somebody else\'s name tag.', rounds: [[ch({ id: 'w4-user', tier: 3, prompt: 'Find everything here that belongs to the user deploy', answers: ['find . -user deploy', 'find -user deploy', 'find . -user deploy -print', 'find . -type f -user deploy'], goal: { output: 'text', match: 'lines' }, pattern: 'find . -user <name>', explain: '-user matches the owner, the name ls -l shows in its third column. -group matches the group.' })]] },
    { kind: 'w4spider', name: 'Open-Door Spider', blurb: 'Spins webs on files that anyone can write to.', rounds: [[ch({ id: 'w4-perm', tier: 3, prompt: 'Find the files that everyone can write to (the other-write bit, 002)', answers: ['find . -perm -002', 'find . -perm /002', 'find -perm -0002', 'find . -type f -perm -002'], goal: { output: 'text', match: 'lines' }, pattern: 'find . -perm -<mode>', explain: '-perm -002 means "at least these bits are set". Without the dash, the mode must match exactly.' })]] },
    { kind: 'w4fern', name: 'Shallow Fern', blurb: 'Its roots go one step down and no further.', rounds: [[ch({ id: 'w4-maxdepth', tier: 3, prompt: 'Find the folders directly inside here, without going any deeper', answers: ['find . -maxdepth 1 -type d', 'find -maxdepth 1 -type d', 'find . -maxdepth 1 -type d -print'], goal: { output: 'text', match: 'lines' }, pattern: 'find . -maxdepth <n> -type d', explain: '-maxdepth 1 stops find one level below the start. Put it first: it is an option for the whole search, not a test.' })]] },
    { kind: 'w4crow', name: 'Contrary Crow', blurb: 'Whatever you look for, it caws "not that one".', rounds: [[ch({ id: 'w4-not', tier: 4, prompt: 'Find the files in camp that are not .txt files', answers: ["find camp -type f ! -name '*.txt'", "find camp -type f -not -name '*.txt'", "find camp ! -name '*.txt' -type f", 'find camp/ -type f \\! -name "*.txt"'], goal: { output: 'text', match: 'lines' }, pattern: "find <folder> -type f ! -name '<pattern>'", explain: '! (or -not) flips the test after it. Tests side by side must all be true: here, a file AND not a .txt.' })]] },
    { kind: 'w4shroom', name: 'Either-Or Toadstool', blurb: 'Two caps on one stalk, and it answers to both.', rounds: [[ch({ id: 'w4-or', tier: 4, prompt: 'Find every .conf file and every .sh file, in one search', answers: ["find . -name '*.conf' -o -name '*.sh'", "find . -name '*.sh' -o -name '*.conf'", "find . \\( -name '*.conf' -o -name '*.sh' \\)", "find . -name '*.conf' -or -name '*.sh'", 'find -name "*.conf" -o -name "*.sh"'], goal: { output: 'text', match: 'lines' }, pattern: "find . -name '<a>' -o -name '<b>'", explain: '-o means or. Group with \\( \\) when you mix it with other tests, because and binds tighter than or.' })]] },
  ],
};

const LEVEL3: Level = {
  id: 'w4-l3', name: 'Lantern Grove', subtitle: 'Search inside the files, then act on them', seconds: 6.2,
  vary: { trail: ['trail', 'track', 'route'] }, shuffle: [[1, 2, 3], [4, 5]],
  fs: WOODS, cwd: W,
  pickups: [{ before: 0, kind: 'man' }, { before: 2, kind: 'coffee' }, { before: 4, kind: 'sudo' }],
  enemies: [
    { kind: 'w4firefly', name: 'Lantern Firefly', blurb: 'Lights up every line that says its name.', rounds: [[ch({ id: 'w4-grep-r', tier: 2, prompt: 'grep: every line that says lantern, in every file below here (.)', answers: ['grep -r lantern .', 'grep -R lantern .', "grep -r 'lantern' .", 'grep --recursive lantern .'], goal: { output: 'text', match: 'lines' }, pattern: 'grep -r <word> <folder>', explain: 'grep -r reads every file under the folder and prints file:line for each match.' })]] },
    { kind: 'w4magpie', name: 'Name Magpie', blurb: 'Collects file names and drops the rest.', rounds: [[ch({ id: 'w4-grep-l', tier: 3, prompt: 'Which files below here (.) mention owl? Print only their names', answers: ['grep -rl owl .', 'grep -lr owl .', 'grep -r -l owl .', 'grep -R --files-with-matches owl .'], goal: { output: 'text', match: 'lines' }, pattern: 'grep -rl <word> <folder>', explain: '-l prints each matching file\'s name once instead of the lines: handy when you only need to know where.' })]] },
    { kind: 'w4pecker', name: 'Tally Woodpecker', blurb: 'Pecks a number next to every line it finds.', rounds: [[ch({ id: 'w4-grep-n', tier: 3, prompt: 'Show the TODO lines in trail/notes.txt with their line numbers', answers: ['grep -n TODO trail/notes.txt', 'grep --line-number TODO trail/notes.txt', "grep -n 'TODO' trail/notes.txt", 'cat trail/notes.txt | grep -n TODO'], goal: { output: 'text', match: 'exact' }, pattern: 'grep -n <word> <file>', explain: '-n puts the line number in front of each match, so you can jump straight to it in an editor.' })]] },
    { kind: 'w4fox', name: 'Shape-Shift Fox', blurb: 'Sometimes fox, sometimes Fox, sometimes FOX.', rounds: [[ch({ id: 'w4-grep-ri', tier: 3, prompt: 'Find fox in any case, in every file under trail', answers: ['grep -ri fox trail', 'grep -ir fox trail', 'grep -r -i fox trail', 'grep -Ri FOX trail', 'grep -ri fox trail/'], goal: { output: 'text', match: 'lines' }, pattern: 'grep -ri <word> <folder>', explain: '-i ignores case, so fox, Fox and FOX all match. Short options combine: -ri.' })]] },
    { kind: 'w4hedgehog', name: 'Counting Hedgehog', blurb: 'Every spine is a tally mark.', rounds: [[ch({ id: 'w4-count', tier: 4, prompt: 'How many .log files are there below here? Print just the number', answers: ["find . -name '*.log' | wc -l", "find . -type f -name '*.log' | wc -l", "find -name '*.log' | wc -l", "find . -iname '*.log' | wc -l"], goal: { output: 'text', match: 'number' }, pattern: "find . -name '<pattern>' | wc -l", explain: 'find prints one path per line, so piping it into wc -l counts what it found.' })]] },
    { kind: 'w4beaver', name: 'Errand Beaver', blurb: 'Carries every log it finds to the next job.', rounds: [[ch({ id: 'w4-exec', tier: 4, prompt: 'Search only the .conf files for port, and print just the names of those that have it', commands: ['find', 'grep'], answers: ["find . -name '*.conf' -exec grep -l port {} +", "find . -name '*.conf' -exec grep -l port {} \\;", "find . -type f -name '*.conf' -exec grep -l port {} +", 'find -name "*.conf" -exec grep -l port {} \';\'', "grep -rl --include='*.conf' port ."], goal: { output: 'text', match: 'lines' }, pattern: "find . -name '<pattern>' -exec grep -l <word> {} +", explain: '-exec runs a command on what find found, with {} standing for the path. End it with \\; to run once per file, or + to pass many files at once.' })]] },
  ],
};

const BOSS: Level = {
  id: 'w4-boss', name: 'The Bramble Hoarder', subtitle: 'Boss: two rounds, several commands on one timer', seconds: 5, boss: true,
  vary: { 'old.example.lab': ['old.example.lab', 'legacy.example.lab', 'retired.example.lab'] },
  fs: {
    ...WOODS,
    [`${W}/camp/stew.tmp`]: 'half a stew\n',
    [`${W}/trail/old/path.tmp`]: 'a path nobody walks\n',
    [`${W}/lookout/scan.tmp`]: 'scan 3 of 9\n',
    [`${W}/cabin/ranger.conf`]: '# ranger station\nname = lookout\nport = 8080\nupstream = old.example.lab\n',
    [`${W}/lookout/relay.conf`]: '# relay\nlisten = 192.0.2.10\nforward = old.example.lab\n',
    [`${W}/cabin/radio.conf`]: 'channel = 3\nport = 9090\nserver = lookout.example.lab\n',
  },
  cwd: W,
  pickups: [{ before: 0, kind: 'coffee' }],
  enemies: [
    {
      kind: 'w4bramble', name: 'The Bramble Hoarder', blurb: 'A knot of roots that hoards leftover files and old names.',
      rounds: [
        [
          ch({ id: 'w4-boss-find', tier: 3, prompt: 'List every leftover .tmp file below here', answers: ["find . -name '*.tmp'", "find -name '*.tmp'", "find . -type f -name '*.tmp'", 'find . -name "*.tmp" -print'], goal: { output: 'text', match: 'lines' }, pattern: "find . -name '<pattern>'", explain: 'Look before you delete: the same search, printed first.' }),
          ch({ id: 'w4-boss-delete', tier: 4, prompt: 'Delete them all, with one find command', answers: ["find . -name '*.tmp' -delete", "find . -name '*.tmp' -exec rm {} \\;", "find . -name '*.tmp' -exec rm {} +", "find . -type f -name '*.tmp' -delete", 'find -name "*.tmp" -exec rm -f {} +'], goal: { output: 'none' }, pattern: "find . -name '<pattern>' -delete", explain: '-delete removes every match. Put it last: find reads left to right, and a -delete first would delete everything.' }),
          ch({ id: 'w4-boss-recount', tier: 4, prompt: 'Prove it: count the .tmp files left', answers: ["find . -name '*.tmp' | wc -l", "find -name '*.tmp' | wc -l", "find . -type f -name '*.tmp' | wc -l"], goal: { output: 'text', match: 'number' }, pattern: "find . -name '<pattern>' | wc -l", explain: 'Zero. The hoard is gone.' }),
        ],
        [
          ch({ id: 'w4-boss-grep-l', tier: 4, prompt: 'Which files below here still name the old host old.example.lab? Names only', answers: ['grep -rl old.example.lab .', 'grep -lr old.example.lab .', "grep -rlF 'old.example.lab' .", "grep -rl 'old\\.example\\.lab' .", 'grep -r -l -F old.example.lab .'], goal: { output: 'text', match: 'lines' }, pattern: 'grep -rl <text> <folder>', explain: 'In a pattern a dot means "any character"; -F (fixed strings) or \\. makes it a plain dot.' }),
          ch({ id: 'w4-boss-grep-n', tier: 4, prompt: 'Now show those lines, with their file names and line numbers', answers: ['grep -rn old.example.lab .', 'grep -nr old.example.lab .', "grep -r -n 'old.example.lab' .", 'grep -Rn old.example.lab .', 'grep -rnF old.example.lab .'], goal: { output: 'text', match: 'lines' }, pattern: 'grep -rn <text> <folder>', explain: 'File, line number, line: everything you need to fix it. Next, in Service Harbor: systemctl and dnf keep the services running.' }),
        ],
      ],
    },
  ],
};

export const WORLD4: WorldDef = {
  n: 4, id: 'w4', name: "Seeker's Woods", skill: 'finding things: find, grep -r',
  tagline: 'Track down lost files and the lines inside them.',
  levels: [LEVEL1, LEVEL2, LEVEL3, BOSS], man: MAN,
  learn: ['Find files by name, case, type, size, owner and permissions with find', 'Narrow a search with -maxdepth, ! (not) and -o (or)', 'Search inside files with grep -r, and act on what find found with -exec and -delete'],
  canNow: [
    { cmds: ['find'], text: 'find files by name (-name, -iname), type (-type f, -type d), size, owner or permissions' },
    { cmds: ['grep'], text: 'search every file below a folder for a word with grep -r, names only with -l' },
    { cmds: ['wc'], text: 'count what find found with | wc -l, and act on it with -exec or -delete' },
  ],
  cheat: [
    ['find . -name \'*.log\'', 'files named like *.log below here (quote the pattern)'],
    ['find . -iname \'*.jpg\'', 'the same, whatever the case of the letters'],
    ['find . -type f · -type d', 'regular files only · folders only'],
    ['find . -size +2k · -user <name> · -perm -002', 'bigger than 2 KiB · owned by a user · anyone may write'],
    ['find . -maxdepth 1 -type d', 'only the folders right here'],
    ['find . ! -name \'*.txt\' · -name a -o -name b', 'not matching · either one'],
    ['grep -r <word> . · grep -rl <word> .', 'every matching line below here · just the file names'],
    ['find . -name \'*.tmp\' -delete', 'delete what it found (-delete goes last)'],
    ['find . -name \'*.conf\' -exec grep -l port {} +', 'run a command on what it found'],
  ],
  clear: { title: "0. Seeker's Woods is found.", text: 'The Bramble Hoarder is untangled. You found files by name, type, size, owner and permissions with find, searched inside them with grep -r, and acted on what you found with -exec and -delete. Next, in Service Harbor: keep the services running and the software installed (systemctl, dnf).' },
  free: { hint: "Try anything: `find . -name '*.log'`, `find . -type d`, `find . -size +2k`, `grep -rn lantern .`, `find . -name '*.conf' -exec grep -l port {} +`…", note: "A fresh copy of Seeker's Woods. Pick a challenge on the left any time." },
};
