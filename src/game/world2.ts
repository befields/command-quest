// World 2, "Pipe Works": text and pipes. grep picks lines out, sort and uniq put them in order and
// count them, wc measures, head, tail and cut slice, and | > >> tee move the text along. Three
// levels and a boss, judged by src/shell/judge.ts like World 1. Every log is made up: example.com
// names and documentation addresses (192.0.2.x, 198.51.100.x, 203.0.113.x) only.

import type { FsSpec } from '../shell/fs.ts';
import { challengeMaker, type Level, type WorldDef } from './types.ts';

export const MAN: Record<string, string> = {
  grep: 'grep - print lines that match patterns',
  sort: 'sort - sort lines of text files',
  uniq: 'uniq - report or omit repeated lines',
  wc: 'wc - print newline, word, and byte counts for each file',
  head: 'head - output the first part of files',
  tail: 'tail - output the last part of files',
  cut: 'cut - remove sections from each line of files',
  tee: 'tee - read from standard input and write to standard output and files',
  cat: 'cat - concatenate files and print on the standard output',
  echo: 'echo - display a line of text',
};

const ch = challengeMaker(MAN);

// ------------------------------------------------------------------ Level 1: grep through the pump log
const PUMP_LOG = [
  '08:00 INFO pump 1 started',
  '08:02 INFO valve A open',
  '08:05 WARN pressure high on pipe 3',
  '08:07 ERROR leak at pipe 3',
  '08:09 INFO valve B open',
  '08:12 error leak at pipe 7',
  '08:15 WARN pressure high on pipe 7',
  '08:20 INFO pump 2 started',
  '08:24 ERROR clog in drain 2',
  '08:30 INFO all valves checked',
].join('\n') + '\n';

// Level 2: valve tags seen on a round, and the flow through each pipe.
const TAGS = 'brass\nteal\ncopper\nbrass\niron\nteal\nbrass\ncopper\n';
const FLOW = 'pipe3 42\npipe7 9\npipe1 120\npipe5 77\npipe2 15\n';

// Level 3: daily water meter readings.
const METERS = [
  'date,station,litres',
  '2026-12-01,north,340',
  '2026-12-02,east,295',
  '2026-12-03,north,410',
  '2026-12-04,south,180',
  '2026-12-05,east,388',
  '2026-12-06,west,260',
  '2026-12-07,north,455',
].join('\n') + '\n';

// Boss: a made-up web server log (documentation addresses only).
const ACCESS = ([
  ['203.0.113.7', '08:01:12', 'GET /index.html', 200, 5120],
  ['198.51.100.23', '08:01:40', 'GET /pumps.html', 200, 2311],
  ['203.0.113.7', '08:02:05', 'GET /valves.html', 404, 196],
  ['192.0.2.10', '08:02:33', 'GET /index.html', 200, 5120],
  ['203.0.113.7', '08:03:01', 'POST /api/flow', 500, 87],
  ['198.51.100.23', '08:03:19', 'GET /tanks.html', 200, 1874],
  ['192.0.2.44', '08:03:58', 'GET /index.html', 200, 5120],
  ['203.0.113.7', '08:04:20', 'GET /old/map.html', 404, 196],
  ['198.51.100.8', '08:04:47', 'GET /index.html', 200, 5120],
  ['192.0.2.10', '08:05:10', 'POST /api/flow', 500, 87],
  ['198.51.100.23', '08:05:36', 'GET /pumps.html', 200, 2311],
  ['203.0.113.7', '08:06:02', 'GET /index.html', 200, 5120],
  ['192.0.2.44', '08:06:29', 'GET /valves.html', 404, 196],
  ['198.51.100.23', '08:06:55', 'GET /status', 200, 64],
  ['192.0.2.10', '08:07:21', 'GET /index.html', 200, 5120],
] as [string, string, string, number, number][]).map(([ip, t, req, code, size]) => `${ip} - - [16/Dec/2026:${t} +0000] "${req} HTTP/1.1" ${code} ${size}`).join('\n') + '\n';

// Every level starts from the same files (so the Practice room's free shell has them all).
const BASE: FsSpec = {
  '/etc/hostname': 'pipe-works\n',
  '/tmp': null,
  '/home/op/.profile': 'export EDITOR=nano\n',
};
const files = (): FsSpec => ({
  ...BASE, '/home/op/pump.log': PUMP_LOG, '/home/op/tags.txt': TAGS, '/home/op/flow.txt': FLOW,
  '/home/op/meters.csv': METERS, '/home/op/access.log': ACCESS,
});

const LEVEL1: Level = {
  id: 'w2-l1', name: 'Drip Lane', subtitle: 'Find the lines that matter', seconds: 9,
  vary: { 'pump.log': ['pump.log', 'valve.log', 'main.log'] }, shuffle: [[0, 1], [2, 3], [4, 5]],
  fs: files(), cwd: '/home/op',
  pickups: [{ before: 2, kind: 'coffee' }, { before: 4, kind: 'tab' }],
  enemies: [
    { kind: 'drip', name: 'Drip Imp', blurb: 'A little leak that drips error lines all over the log.', rounds: [[ch({ id: 'w2-grep', tier: 1, prompt: 'Type: grep ERROR pump.log', answers: ['grep ERROR pump.log', "grep 'ERROR' pump.log", 'grep "ERROR" pump.log', 'grep -e ERROR pump.log', 'cat pump.log | grep ERROR', 'grep ERROR < pump.log'], goal: { output: 'text', match: 'exact' }, pattern: 'grep <pattern> <file>', explain: 'grep prints only the lines that contain the pattern. Capital letters count: ERROR is not error.' })]] },
    { kind: 'eel', name: 'Two-Tone Eel', blurb: 'Half its stripes shout, half whisper.', rounds: [[ch({ id: 'w2-grep-i', tier: 1, prompt: 'Type: grep -i error pump.log', answers: ['grep -i error pump.log', 'grep -i ERROR pump.log', 'grep --ignore-case error pump.log', 'grep -i Error pump.log', 'cat pump.log | grep -i error'], goal: { output: 'text', match: 'exact' }, pattern: 'grep -i <pattern> <file>', explain: 'grep -i ignores case, so error, ERROR and Error all match.' })]] },
    { kind: 'gauge', name: 'Tally Gauge', blurb: 'Its needle spins, and nobody knows how many warnings there were.', rounds: [[ch({ id: 'w2-grep-c', tier: 2, prompt: 'bash: count the lines with WARN in pump.log', answers: ['grep -c WARN pump.log', 'grep --count WARN pump.log', 'grep WARN pump.log | wc -l', 'cat pump.log | grep -c WARN', "grep -c 'WARN' pump.log"], goal: { output: 'text', match: 'number' }, pattern: 'grep -c <pattern> <file>', explain: 'grep -c prints how many lines match instead of the lines. grep WARN pump.log | wc -l gets the same number.' })]] },
    { kind: 'backflow', name: 'Backflow Blob', blurb: 'Water running the wrong way: it wants everything except the usual.', rounds: [[ch({ id: 'w2-grep-v', tier: 2, prompt: 'bash: show the lines of pump.log without INFO', answers: ['grep -v INFO pump.log', 'grep --invert-match INFO pump.log', "grep -v 'INFO' pump.log", 'cat pump.log | grep -v INFO', 'grep -v -w INFO pump.log'], goal: { output: 'text', match: 'exact' }, pattern: 'grep -v <pattern> <file>', explain: 'grep -v (invert) prints the lines that do NOT match. Handy for hiding the noise.' })]] },
    { kind: 'pipeworm', name: 'Pipe Worm', blurb: 'A segmented worm that lost count of where it hides.', rounds: [[ch({ id: 'w2-grep-n', tier: 3, prompt: 'Show the lines about pipe 7 in pump.log, with their line numbers', answers: ["grep -n 'pipe 7' pump.log", 'grep -n "pipe 7" pump.log', "grep --line-number 'pipe 7' pump.log", "grep -n -e 'pipe 7' pump.log", "cat pump.log | grep -n 'pipe 7'"], goal: { output: 'text', match: 'exact' }, pattern: "grep -n '<two words>' <file>", explain: 'grep -n puts each line\'s number in front. Quotes keep "pipe 7" as one pattern; without them grep would look for "pipe" in a file named 7.' })]] },
    { kind: 'fork', name: 'Forked Pipe Fiend', blurb: 'Two pipes, one creature: a leak down one branch, a clog down the other.', rounds: [[ch({ id: 'w2-grep-e', tier: 3, prompt: 'Show the lines of pump.log that have leak or clog, in one grep', answers: ["grep -E 'leak|clog' pump.log", "grep -E 'clog|leak' pump.log", "grep --extended-regexp 'leak|clog' pump.log", "grep 'leak\\|clog' pump.log", 'grep -E "leak|clog" pump.log'], goal: { output: 'text', match: 'exact' }, pattern: "grep -E 'a|b' <file>", explain: 'With grep -E, a | inside the quotes means "or". The quotes matter: outside them, | would be a pipe.' })]] },
  ],
};

// ------------------------------------------------------------------ Level 2: counting and sorting

const LEVEL2: Level = {
  id: 'w2-l2', name: 'Valve Yard', subtitle: 'Put it in order, then count it', seconds: 7.5,
  vary: { 'tags.txt': ['tags.txt', 'labels.txt', 'marks.txt'], 'flow.txt': ['flow.txt', 'rates.txt', 'levels.txt'] }, shuffle: [[1, 2], [3, 4]],
  fs: files(), cwd: '/home/op',
  pickups: [{ before: 1, kind: 'man' }, { before: 3, kind: 'coffee' }, { before: 5, kind: 'sudo' }],
  enemies: [
    { kind: 'stack', name: 'Tumble Stack', blurb: 'Washers piled in no order at all.', rounds: [[ch({ id: 'w2-sort', tier: 1, prompt: 'Type: sort tags.txt', answers: ['sort tags.txt', 'sort ./tags.txt', 'sort < tags.txt', 'cat tags.txt | sort'], goal: { output: 'text', match: 'exact' }, pattern: 'sort <file>', explain: 'sort prints the lines in order, A to Z. The file itself doesn\'t change.' })]] },
    { kind: 'bubbles', name: 'Copycat Bubbles', blurb: 'Every bubble has a twin, and the twins have twins.', rounds: [[ch({ id: 'w2-uniq', tier: 2, prompt: 'bash: sort tags.txt and drop the repeated lines', answers: ['sort tags.txt | uniq', 'sort -u tags.txt', 'sort --unique tags.txt', 'cat tags.txt | sort | uniq', 'cat tags.txt | sort -u'], goal: { output: 'text', match: 'exact' }, pattern: '<command> | uniq', explain: 'uniq drops a line that repeats the one just before it, so sort first to put the twins side by side. sort -u does both at once.' })]] },
    { kind: 'toad', name: 'Tally Toad', blurb: 'Keeps score on its back, then forgets the score.', rounds: [[ch({ id: 'w2-uniq-c', tier: 2, prompt: 'bash: count how many times each tag appears in tags.txt', answers: ['sort tags.txt | uniq -c', 'sort tags.txt | uniq --count', 'cat tags.txt | sort | uniq -c', 'sort < tags.txt | uniq -c'], goal: { output: 'text', match: 'exact' }, pattern: 'sort <file> | uniq -c', explain: 'uniq -c puts a count in front of each line. The | pipe hands sort\'s output straight to uniq.' })]] },
    { kind: 'meter', name: 'Meter Mite', blurb: 'Nibbles the numbers off the water meter.', rounds: [[ch({ id: 'w2-wc-l', tier: 3, prompt: 'How many lines are in flow.txt? Print the number', answers: ['wc -l flow.txt', 'wc -l < flow.txt', 'wc --lines flow.txt', 'cat flow.txt | wc -l', "grep -c '' flow.txt"], goal: { output: 'text', match: 'number' }, pattern: 'wc -l <file>', explain: 'wc -l counts lines (wc alone counts lines, words and bytes). With < or a pipe, it prints just the number, no file name.' })]] },
    { kind: 'ladder', name: 'Ladder Lizard', blurb: 'Climbs from the biggest flow to the smallest, if you line the rungs up.', rounds: [[ch({ id: 'w2-sort-nr', tier: 3, prompt: 'Sort flow.txt by its numbers (column 2), biggest first', answers: ['sort -k2 -nr flow.txt', 'sort -k 2 -n -r flow.txt', 'sort -rn -k2 flow.txt', 'sort -k2nr flow.txt', 'sort -k2,2nr flow.txt', 'cat flow.txt | sort -k2 -nr'], goal: { output: 'text', match: 'exact' }, pattern: 'sort -k <column> -n -r <file>', explain: 'sort -n compares numbers (so 9 comes before 42), -r reverses, and -k2 sorts by the second column.' })]] },
    { kind: 'hydra', name: 'Headcount Hydra', blurb: 'So many heads, but how many different ones?', rounds: [[ch({ id: 'w2-distinct', tier: 4, prompt: 'How many different tags are in tags.txt? Print just the number', answers: ['sort -u tags.txt | wc -l', 'sort tags.txt | uniq | wc -l', 'cat tags.txt | sort -u | wc -l', 'sort tags.txt | uniq -c | wc -l'], goal: { output: 'text', match: 'number' }, pattern: 'sort -u <file> | wc -l', explain: 'Three tools, two pipes: sort -u keeps one of each, and wc -l counts what is left.' })]] },
  ],
};

// ------------------------------------------------------------------ Level 3: slicing and saving

const LEVEL3: Level = {
  id: 'w2-l3', name: 'Tank Row', subtitle: 'Slice it, save it, add to it', seconds: 6.2,
  vary: { 'meters.csv': ['meters.csv', 'readings.csv', 'gauges.csv'], 'stations.txt': ['stations.txt', 'sites.txt', 'places.txt'], 'top.txt': ['top.txt', 'best.txt', 'peak.txt'] }, shuffle: [[1, 2], [3, 4]],
  fs: files(), cwd: '/home/op',
  pickups: [{ before: 0, kind: 'man' }, { before: 2, kind: 'coffee' }, { before: 4, kind: 'sudo' }],
  enemies: [
    { kind: 'periscope', name: 'Peeking Periscope', blurb: 'Only ever looks at the top.', rounds: [[ch({ id: 'w2-head', tier: 1, prompt: 'Type: head -3 meters.csv', answers: ['head -3 meters.csv', 'head -n 3 meters.csv', 'head -n3 meters.csv', 'head --lines=3 meters.csv', 'cat meters.csv | head -3'], goal: { output: 'text', match: 'exact' }, pattern: 'head -n <count> <file>', explain: 'head prints the first lines of a file (10 if you don\'t say). -3 is short for -n 3.' })]] },
    { kind: 'tadpole', name: 'Drain Tadpole', blurb: 'All tail, wriggling out of the end of the pipe.', rounds: [[ch({ id: 'w2-tail', tier: 2, prompt: 'bash: show the last 2 lines of meters.csv', answers: ['tail -2 meters.csv', 'tail -n 2 meters.csv', 'tail -n2 meters.csv', 'tail --lines=2 meters.csv', 'cat meters.csv | tail -2'], goal: { output: 'text', match: 'exact' }, pattern: 'tail -n <count> <file>', explain: 'tail prints the last lines, where the newest entries of a log usually are.' })]] },
    { kind: 'snipcrab', name: 'Snip Crab', blurb: 'Its claws cut a line into pieces at every comma.', rounds: [[ch({ id: 'w2-cut', tier: 2, prompt: 'bash: show only column 2 of meters.csv (columns split by commas)', answers: ['cut -d, -f2 meters.csv', "cut -d ',' -f 2 meters.csv", 'cut -d"," -f2 meters.csv', 'cut --delimiter=, --fields=2 meters.csv', 'cut -f2 -d, meters.csv', 'cat meters.csv | cut -d, -f2'], goal: { output: 'text', match: 'exact' }, pattern: 'cut -d <sep> -f <column> <file>', explain: 'cut -d, splits each line at the commas and -f2 keeps the second piece.' })]] },
    { kind: 'tank', name: 'Empty Tank', blurb: 'A tank that wants filling, and the words keep spilling on the screen.', rounds: [[ch({ id: 'w2-redirect', tier: 3, prompt: 'Save column 2 of meters.csv into a new file stations.txt', answers: ['cut -d, -f2 meters.csv > stations.txt', 'cut -d , -f 2 meters.csv > stations.txt', 'cut -f2 -d, meters.csv >stations.txt', 'cat meters.csv | cut -d, -f2 > stations.txt', 'cut -d, -f2 meters.csv | tee stations.txt'], goal: { output: 'none' }, pattern: '<command> > <file>', explain: '> sends the output into a file instead of the screen. Careful: it empties the file first if it already exists.' })]] },
    { kind: 'hopper', name: 'Hungry Hopper', blurb: 'A funnel that is always hungry for one more line.', rounds: [[ch({ id: 'w2-append', tier: 3, prompt: 'Add the line 2026-12-08,south,222 to the end of meters.csv', answers: ['echo 2026-12-08,south,222 >> meters.csv', "echo '2026-12-08,south,222' >> meters.csv", 'echo "2026-12-08,south,222" >> meters.csv', 'echo 2026-12-08,south,222 | tee -a meters.csv', 'echo 2026-12-08,south,222 | tee --append meters.csv'], goal: { output: 'none' }, pattern: 'echo <text> >> <file>', explain: '>> appends: it adds to the end and keeps what was there. One > would have wiped the file.' })]] },
    { kind: 'teejunction', name: 'Tee Junction Troll', blurb: 'A T-shaped pipe that sends the flow two ways at once.', rounds: [[ch({ id: 'w2-tee', tier: 4, prompt: 'Show the 3 biggest litre readings (column 3) in meters.csv, biggest first, and save them in top.txt too', answers: ['cut -d, -f3 meters.csv | sort -nr | head -3 | tee top.txt', 'cut -d, -f3 meters.csv | sort -rn | head -n 3 | tee top.txt', 'tail -n +2 meters.csv | cut -d, -f3 | sort -nr | head -3 | tee top.txt', 'cat meters.csv | cut -d, -f3 | sort -nr | head -3 | tee top.txt', 'sort -t, -k3 -nr meters.csv | head -3 | cut -d, -f3 | tee top.txt'], goal: { output: 'text', match: 'exact' }, pattern: '<command> | tee <file>', explain: 'tee is a T in the pipe: it writes the text into a file and passes it on to the screen.' })]] },
  ],
};

// ------------------------------------------------------------------ Boss: the Great Clog

const BOSS: Level = {
  id: 'w2-boss', name: 'The Great Clog', subtitle: 'Boss: two rounds of pipelines on one timer', seconds: 5, boss: true,
  vary: { 'access.log': ['access.log', 'web.log', 'requests.log'], 'errors.log': ['errors.log', 'fails.log', 'bad.log'] },
  fs: files(), cwd: '/home/op',
  pickups: [{ before: 0, kind: 'coffee' }],
  enemies: [
    {
      kind: 'greatclog', name: 'The Great Clog', blurb: 'A web server log so blocked up that nobody can see who is knocking.',
      rounds: [
        [
          ch({ id: 'w2-boss-404', tier: 3, prompt: 'How many requests in access.log got a 404? Print the number', answers: ["grep -c ' 404 ' access.log", 'grep -c " 404 " access.log', "grep ' 404 ' access.log | wc -l", 'grep -cw 404 access.log', "cut -d' ' -f9 access.log | grep -c 404"], goal: { output: 'text', match: 'number' }, pattern: "grep -c '<text>' <file>", explain: 'The spaces around 404 stop it matching a 404 hiding inside a longer number.' }),
          ch({ id: 'w2-boss-500', tier: 3, prompt: 'Save the lines of access.log with a 500 status into errors.log', answers: ["grep ' 500 ' access.log > errors.log", 'grep " 500 " access.log > errors.log', 'grep -w 500 access.log > errors.log', "grep ' 500 ' access.log | tee errors.log", "cat access.log | grep ' 500 ' > errors.log"], goal: { output: 'none' }, pattern: "grep '<text>' <file> > <new file>", explain: 'grep picks the lines, > catches them in a file for later.' }),
        ],
        [
          ch({ id: 'w2-boss-ips', tier: 3, prompt: 'Show only the IP addresses (field 1, split by spaces) of access.log', answers: ["cut -d' ' -f1 access.log", 'cut -d " " -f 1 access.log', "cut -d ' ' -f1 access.log", "cut -f1 -d' ' access.log", "cat access.log | cut -d' ' -f1"], goal: { output: 'text', match: 'exact' }, pattern: "cut -d' ' -f1 <file>", explain: 'A space as the separator needs quotes: -d\' \'.' }),
          ch({ id: 'w2-boss-distinct', tier: 4, prompt: 'How many different IP addresses are in access.log? Print the number', answers: ["cut -d' ' -f1 access.log | sort -u | wc -l", "cut -d' ' -f1 access.log | sort | uniq | wc -l", "cut -d ' ' -f1 access.log | sort -u | wc -l", "cat access.log | cut -d' ' -f1 | sort -u | wc -l"], goal: { output: 'text', match: 'number' }, pattern: '<cut> | sort -u | wc -l', explain: 'Cut, sort -u, count: each tool does one small job.' }),
          ch({ id: 'w2-boss-top3', tier: 4, prompt: 'Show the top 3 IP addresses in access.log with their request counts, busiest first', answers: ["cut -d' ' -f1 access.log | sort | uniq -c | sort -nr | head -3", "cut -d' ' -f1 access.log | sort | uniq -c | sort -rn | head -n 3", "cut -d ' ' -f1 access.log | sort | uniq -c | sort -nr | head -n3", "cat access.log | cut -d' ' -f1 | sort | uniq -c | sort -nr | head -3"], goal: { output: 'text', match: 'exact' }, pattern: 'cut | sort | uniq -c | sort -nr | head -3', explain: 'Five small tools joined by pipes beat one big program. Next, on Permission Peak: chmod, chown and sudo decide who may read, change and run a file.' }),
        ],
      ],
    },
  ],
};

export const WORLD2: WorldDef = {
  n: 2, id: 'w2', name: 'Pipe Works', skill: 'pipes and text: |, >, grep, sort, uniq, wc, head, tail, cut',
  tagline: 'Send text through pipes and pick out what matters.',
  levels: [LEVEL1, LEVEL2, LEVEL3, BOSS], man: MAN,
  learn: ['Pick out the lines you need with grep and its flags (-i, -c, -v, -n, -E)', 'Sort, count and slice text: sort, uniq -c, wc -l, head, tail, cut', 'Join commands with | and save their output with >, >> and tee'],
  canNow: [
    { cmds: ['grep'], text: 'pull the lines that matter out of a log with grep, ignoring case (-i), counting (-c) or leaving lines out (-v)' },
    { cmds: ['sort', 'uniq', 'wc'], text: 'put text in order and count it: sort, uniq -c and wc -l' },
    { cmds: ['head', 'tail', 'cut', 'tee', 'echo'], text: 'slice text with head, tail and cut, and save it with >, >> or tee' },
  ],
  cheat: [
    ['grep <word> <file>', 'lines that contain the word'],
    ['grep -i · -c · -v · -n · -E \'a|b\'', 'any case · count · lines without · line numbers · either word'],
    ['sort · sort -u · sort -k2 -nr', 'in order · without repeats · by column 2, numbers, biggest first'],
    ['sort <file> | uniq -c', 'how many times each line appears (uniq needs sorted input)'],
    ['wc -l <file>', 'count the lines'],
    ['head -n 3 · tail -n 2', 'the first 3 lines · the last 2'],
    ['cut -d, -f2 <file>', 'column 2, columns split by commas'],
    ['<cmd> > <file> · >> <file>', 'save the output (replaces the file) · add to the end'],
    ['<cmd> | tee <file>', 'show the output and save it too'],
  ],
  clear: { title: '0. Pipe Works flows again.', text: 'The Great Clog is cleared. You picked lines with grep, sorted and counted with sort, uniq and wc, sliced with head, tail and cut, and saved text with >, >> and tee. Next, on Permission Peak: who may read, change and run a file (chmod, chown, sudo).' },
  free: { hint: 'Try anything: `grep -i error pump.log`, `sort tags.txt | uniq -c`, `cut -d, -f2 meters.csv`, `head -3`, `> file`…', note: 'A fresh copy of Pipe Works\' files. Pick a challenge on the left any time.' },
};
