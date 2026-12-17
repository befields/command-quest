// The field guide: in Easy, the first time a goal needs a command form the player has not beaten yet,
// a card shows that form among four or five related ones, each with one line on what it does. The
// player reads, presses Enter, the card goes, and they type from memory. The clock waits.
// Every form a goal asks for (its `pattern`, tier 2 and up) has a line here; tests/learning.test.ts
// checks that. Placeholders in <angle brackets> are filled in from the goal.
import type { Challenge, Level, WorldDef } from './types.ts';
import type { Rng } from './variant.ts';
import { WORLDS } from './worlds.ts';

export const GUIDE: Record<string, string> = {
  // World 1: files and folders
  'ls': 'list what is in the folder you are in',
  'ls -a': 'list everything, hidden files too (names that start with a dot)',
  'ls -l -a': 'long format (permissions, owner, size, date) with hidden files; short options combine: ls -la',
  'ls -l <folder>': 'list a folder in long format: permissions, owner, size and date for each file',
  'cd ..': 'go up one folder, to the parent of where you are',
  'cat <file>': 'print a file to the screen',
  'mkdir <name>': 'make a new, empty folder',
  'mkdir -p <path>': 'make a folder and every missing folder on the way to it',
  'cp <file> <dest>': 'copy a file; into a folder, the copy keeps its name',
  'cp -r <folder> <dest>': 'copy a folder and everything inside it',
  'mv <old> <new>': 'rename a file (the same folder, a new name)',
  'mv <file> <folder>': 'move a file into a folder; it keeps its name and leaves where it was',
  'rm <file>': 'delete a file, with no undo',
  'rmdir <folder>': 'delete a folder, only if it is empty',
  'rm -r <folder>': 'delete a folder and everything in it, with no undo',
  '<command> && <command>': 'run the second command only if the first one succeeded',
  // World 2: pipes and text
  'grep -c <pattern> <file>': 'count the lines that match, instead of printing them',
  'grep -v <pattern> <file>': 'print the lines that do NOT match',
  "grep -n '<two words>' <file>": 'print matching lines with their line numbers; quote a pattern with a space in it',
  "grep -E 'a|b' <file>": 'extended patterns: a|b matches lines with a or with b',
  '<command> | uniq': 'drop repeated lines that sit next to each other',
  'sort <file> | uniq -c': 'sort, then count each distinct line (uniq only sees neighbours, so sort first)',
  'wc -l <file>': 'count the lines in a file',
  'sort -k <column> -n -r <file>': 'sort by a column (-k), as numbers (-n), biggest first (-r)',
  'sort -u <file> | wc -l': 'count the distinct lines: sort -u keeps one of each, wc -l counts them',
  'tail -n <count> <file>': 'print the last lines of a file (head prints the first)',
  'cut -d <sep> -f <column> <file>': 'print one column of each line; -d sets the separator, -f picks the column',
  '<command> > <file>': 'save a command\'s output in a file, replacing what was there',
  'echo <text> >> <file>': 'add a line to the end of a file, keeping what was there',
  '<command> | tee <file>': 'show the output and save it in a file at the same time',
  "grep -c '<text>' <file>": 'count the lines that contain the text',
  "grep '<text>' <file> > <new file>": 'save the matching lines in a new file',
  "cut -d' ' -f1 <file>": 'the first word of every line (columns split by spaces)',
  '<cut> | sort -u | wc -l': 'cut out a column, keep one of each value, count them',
  'cut | sort | uniq -c | sort -nr | head -3': 'the three most common values: count each, sort by count, take the top',
  // World 3: users and permissions
  'id -Gn': 'list the names of the groups you belong to',
  'ls -l <file>': 'show a file\'s permissions (rwx letters), owner and group',
  'ls -ld <folder>': 'show the folder itself in long format, not what is inside it',
  'chmod +x <file>': 'make a file executable, so it can run as a program',
  './<script>': 'run a program in this folder (./ says "here"; the shell does not look here by itself)',
  'chmod 600 <file>': 'octal mode: the owner may read and write, nobody else may do anything',
  'chmod go-w <file>': 'take write permission away from the group (g) and others (o)',
  'chmod a+r <file>': 'let everyone (a: all) read the file',
  'chmod u+x <file> && ./<file>': 'let the owner (u) run it, then run it if that worked',
  'sudo <command>': 'run one command as root',
  'chgrp <group> <file>': 'give a file to another group you belong to',
  'sudo chown <user> <file>': 'give a file to another user (only root may)',
  'echo <text> | sudo tee <file>': 'write to a file root owns: tee runs as root, the shell\'s > would not',
  'echo <text> | sudo tee -a <file>': 'add a line to a file root owns, keeping what was there',
  'sudo chown <user>:<group> <file>': 'change the owner and the group in one go',
  'sudo chmod <mode> <file>': 'change the permissions of a file root owns',
  'sudo chmod 644 <file>': 'octal 644: the owner reads and writes, everyone else only reads',
  'sudo -u <user> <command>': 'run one command as another user instead of root',
  // World 4: finding things
  'find . -name <name>': 'find files with exactly this name, anywhere below here',
  "find . -iname '<pattern>'": 'find by name, ignoring upper and lower case; quote a pattern with *',
  'find . -type d': 'find only folders (d: directories)',
  'find <folder> -type f': 'find only files (f: regular files) below a folder',
  'find <start> -name <name>': 'start the search in another folder, by its full path',
  'find . -empty': 'find empty files and folders',
  'find . -type f -size +<n>k': 'find files bigger than n kilobytes (+ means more than)',
  'find . -user <name>': 'find files a user owns',
  'find . -perm -<mode>': 'find files that have at least these permission bits set',
  'find . -maxdepth <n> -type d': 'only look n folders deep',
  "find <folder> -type f ! -name '<pattern>'": '! means not: files whose name does not match',
  "find . -name '<a>' -o -name '<b>'": '-o means or: files that match either name',
  'grep -r <word> <folder>': 'search inside every file below a folder; prints file and line',
  'grep -rl <word> <folder>': 'search every file below a folder, print only the names of files that match',
  'grep -n <word> <file>': 'print matching lines with their line numbers',
  'grep -ri <word> <folder>': 'search every file below a folder, ignoring case',
  "find . -name '<pattern>' | wc -l": 'count what find found, one line per file',
  "find . -name '<pattern>' -exec grep -l <word> {} +": 'run grep on every file find found ({} stands for them)',
  "find . -name '<pattern>'": 'find files whose names match a pattern (quote the * so the shell leaves it to find)',
  "find . -name '<pattern>' -delete": 'delete what find found, with no undo: run it without -delete first',
  'grep -rl <text> <folder>': 'names of the files below a folder that contain the text',
  'grep -rn <text> <folder>': 'every matching line below a folder, with file name and line number',
  // World 5: services and packages
  'systemctl is-active <service>': 'one word: active or inactive (exit 0 only when it is running)',
  'systemctl is-enabled <service>': 'one word: enabled or disabled (does it start at boot?)',
  'systemctl list-units --type=service': 'a table of the services systemd has loaded',
  'systemctl --failed': 'list the units that failed',
  'sudo systemctl stop <service>': 'stop a service now; enable or disable decides boot',
  'sudo systemctl restart <service>': 'stop and start a service, to load new settings',
  'sudo systemctl enable <service>': 'start the service at every boot (does not start it now)',
  'sudo systemctl enable --now <service>': 'start at every boot, and start right now',
  'sudo systemctl disable <service>': 'do not start the service at boot (leaves it running now)',
  'sudo systemctl disable --now <service>': 'stop it now and keep it stopped after a reboot',
  'dnf search <word>': 'look for a word in package names and summaries; only reads, no sudo',
  'dnf info <package>': 'a package\'s version, repository and summary',
  'sudo dnf install -y <package>': 'install a package; -y answers yes to the question',
  'sudo dnf remove -y <package>': 'remove a package; -y answers yes',
  'rpm -q <package>': 'is it installed? prints its full name, or "not installed"',
  'rpm -ql <package>': 'list the files a package installed',
};

/** Look-alikes no goal asks for, so a card makes you tell neighbours apart (cd .. from cd ~ and cd -). */
export const EXTRA: Record<string, string> = {
  'cd <folder>': 'go into a folder',
  'cd ~': 'go to your home folder',
  'cd -': 'go back to the folder you were in before',
  'ls -l': 'long format: permissions, owner, size and date for each file',
  'ls -R': 'list a folder and every folder below it',
  'head <file>': 'print the first 10 lines of a file',
  'touch <file>': 'make an empty file (or update its time if it exists)',
  'rm -i <file>': 'ask before deleting each file',
  'cp -i <file> <dest>': 'ask before overwriting a file that is already there',
  'mv -i <old> <new>': 'ask before overwriting a file that is already there',
  'grep -i <pattern> <file>': 'match whatever the upper and lower case',
  'grep -w <word> <file>': 'match whole words only',
  'sort -r <file>': 'sort in reverse order',
  'wc -w <file>': 'count the words in a file',
  'head -n <count> <file>': 'print the first lines of a file',
  'chmod 755 <file>': 'octal 755: the owner reads, writes and runs; everyone else reads and runs',
  'chmod -R <mode> <folder>': 'change the permissions of a folder and everything in it',
  'whoami': 'print your user name',
  'find . -mtime -<n>': 'find files changed in the last n days',
  'systemctl status <service>': 'is it loaded, enabled at boot, running? with its latest log lines',
  'sudo systemctl start <service>': 'start a service now, for this boot only',
  'sudo dnf upgrade': 'upgrade every installed package',
  'rpm -qi <package>': 'information about an installed package',
};

const head = (p: string) => p.replace(/^sudo (-u <user> )?/, '').split(/[\s|]/)[0];

/** The card's lines for a goal: its own form plus up to four related ones (same command first, then
 *  the same level, then the same world), in a shuffled order. */
export function guideFor(c: Challenge, level: Level, world: WorldDef, random: Rng): [string, string][] {
  const own = c.pattern;
  const meaning = (p: string) => GUIDE[p] ?? EXTRA[p] ?? '';
  const patterns = (ls: Level[]) => [...new Set(ls.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().filter((x) => x.tier >= 2).map((x) => x.pattern))))].filter((p) => p !== own && GUIDE[p]);
  // forms from this world and the ones before it, never from worlds the player has not reached
  const sofar = patterns(WORLDS.filter((w) => w.n <= world.n).flatMap((w) => w.levels));
  const inWorld = patterns(world.levels), inLevel = patterns([level]);
  const lookalikes = [...Object.keys(EXTRA), ...sofar].filter((p) => p !== own && head(p) === head(own));
  const pick: string[] = [];
  // up to three look-alikes (the same command), then the rest of the level and the world
  for (const p of lookalikes) if (!pick.includes(p) && pick.length < 3) pick.push(p);
  for (const p of [...inLevel, ...inWorld]) if (!pick.includes(p) && pick.length < 4) pick.push(p);
  const lines = [own, ...pick];
  for (let i = lines.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [lines[i], lines[j]] = [lines[j], lines[i]]; }
  return lines.map((p) => [p, meaning(p)]);
}
