// Differential test for Worlds 2-4: pipes, redirection, the text tools, find and chmod run in real
// bash + GNU tools (a fresh mktemp -d folder, LC_ALL=C, umask 022) and in the simulation. Compares
// exit status, files afterwards (with their modes), the first error line, and the output: exactly,
// or as sorted lines where real tools print in directory order (find, grep -r).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync, statSync, readFileSync, chmodSync, openSync, fstatSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Shell } from '../src/shell/shell.ts';

const HAS_BASH = spawnSync('bash', ['-c', 'true']).status === 0;
const LOG = 'INFO boot ok\nWARN disk 91%\nERROR disk full\nINFO user op login\nERROR net down\nwarn lower case\nINFO done\n';
const SPEC: Record<string, string | null> = {
  'app.log': LOG, 'fruit.txt': 'pear\napple\nfig\napple\nbanana\nfig\napple\n', 'nums.txt': '10\n9\n100\n-3\n2.5\n9\n',
  'people.csv': 'name,team,score\nada,red,90\nbob,blue,75\ncy,red,82\n', 'notes.txt': 'line one\n\nline three\n', 'empty.txt': '',
  'src/main.c': 'int main() { return 0; }\n', 'src/util.c': '// TODO tidy\nint add(int a, int b) { return a + b; }\n', 'src/README': 'TODO: write docs\n',
  'src/old/legacy.c': '// TODO remove\n', 'logs/a.log': 'ERROR one\n', 'logs/b.log': 'ok\n', 'logs/deep/c.log': 'ERROR two\nERROR three\n', 'tmp': null,
  'deploy.sh': 'echo deployed\n', 'secret.txt': 'hush\n', 'Photo.JPG': 'img', 'photo.jpg': 'img2',
};
type Mode = 'exact' | 'sorted';
const CASES: [string, Mode][] = [
  // grep
  ['grep ERROR app.log', 'exact'], ['grep -c ERROR app.log', 'exact'], ['grep -i warn app.log', 'exact'], ['grep -v INFO app.log', 'exact'],
  ['grep -n disk app.log', 'exact'], ['grep -w ERROR app.log', 'exact'], ['grep -x fig fruit.txt', 'exact'], ['grep -o "disk [a-z]*" app.log', 'exact'],
  ['grep -E "ERROR|WARN" app.log', 'exact'], ['grep "ERROR\\|WARN" app.log', 'exact'], ['grep -F "91%" app.log', 'exact'], ['grep "^INFO" app.log', 'exact'],
  ['grep "down$" app.log', 'exact'], ['grep "[0-9][0-9]%" app.log', 'exact'], ['grep -l TODO src/main.c src/util.c src/README', 'exact'],
  ['grep -c ERROR app.log logs/a.log', 'exact'], ['grep nope app.log', 'exact'], ['grep ERROR nope.txt', 'exact'], ['grep ERROR src', 'exact'],
  ['grep -q ERROR app.log', 'exact'], ['grep -r TODO src', 'sorted'], ['grep -rl ERROR logs', 'sorted'], ['grep -rn TODO .', 'sorted'], ['grep -r TODO', 'sorted'],
  ['grep -rc ERROR logs', 'sorted'], ['grep -h ERROR logs/a.log logs/deep/c.log', 'exact'], ['grep -e INFO app.log', 'exact'], ['grep "[[:digit:]]" app.log', 'exact'],
  ['cat app.log | grep ERROR', 'exact'], ['grep ERROR < app.log', 'exact'], ['grep -i error app.log | grep -v net', 'exact'],
  // head and tail
  ['head -n 3 app.log', 'exact'], ['head -3 app.log', 'exact'], ['head app.log', 'exact'], ['tail -n 2 app.log', 'exact'], ['tail -2 app.log', 'exact'],
  ['tail -n +5 app.log', 'exact'], ['head -n -2 app.log', 'exact'], ['head -n 1 app.log fruit.txt', 'exact'], ['tail -n 1 fruit.txt nums.txt', 'exact'],
  ['head -n x app.log', 'exact'], ['head nope', 'exact'], ['cat app.log | head -n 2', 'exact'], ['tail -n 0 app.log', 'exact'],
  // sort, uniq
  ['sort fruit.txt', 'exact'], ['sort -r fruit.txt', 'exact'], ['sort -u fruit.txt', 'exact'], ['sort nums.txt', 'exact'], ['sort -n nums.txt', 'exact'],
  ['sort -rn nums.txt', 'exact'], ['sort -t, -k3 -n people.csv', 'exact'], ['sort -t, -k2,2 people.csv', 'exact'], ['sort -f fruit.txt Photo.JPG', 'exact'],
  ['sort fruit.txt | uniq', 'exact'], ['sort fruit.txt | uniq -c', 'exact'], ['sort fruit.txt | uniq -d', 'exact'], ['sort fruit.txt | uniq -u', 'exact'],
  ['sort fruit.txt | uniq -c | sort -rn', 'exact'], ['sort fruit.txt | uniq -c | sort -rn | head -n 1', 'exact'], ['uniq fruit.txt', 'exact'],
  ['sort -o sorted.txt fruit.txt', 'exact'], ['sort nope', 'exact'], ['sort -k 2 app.log', 'exact'],
  // wc
  ['wc app.log', 'exact'], ['wc -l app.log', 'exact'], ['wc -w app.log', 'exact'], ['wc -c app.log', 'exact'], ['wc -l app.log fruit.txt', 'exact'],
  ['wc -l < app.log', 'exact'], ['cat app.log | wc -l', 'exact'], ['cat app.log | wc', 'exact'], ['wc < app.log', 'exact'], ['wc empty.txt', 'exact'],
  ['grep ERROR app.log | wc -l', 'exact'], ['ls | wc -l', 'exact'], ['wc -lw fruit.txt nums.txt', 'exact'], ['wc nope', 'exact'],
  // cut, tee
  ['cut -d, -f1 people.csv', 'exact'], ['cut -d, -f1,3 people.csv', 'exact'], ['cut -d, -f2- people.csv', 'exact'], ['cut -c1-4 app.log', 'exact'],
  ['cut -d" " -f1 app.log | sort | uniq -c', 'exact'], ['cut -f1 people.csv', 'exact'], ['grep ERROR app.log | tee errors.txt', 'exact'],
  ['echo one | tee -a notes.txt', 'exact'],
  // redirection
  ['grep ERROR app.log > errors.txt', 'exact'], ['echo hello > hi.txt', 'exact'], ['echo more >> notes.txt', 'exact'], ['sort fruit.txt > fruit.txt', 'exact'],
  ['cat nope 2> err.txt', 'exact'], ['cat nope 2>/dev/null', 'exact'], ['cat nope > out.txt 2>&1', 'exact'],
  ['echo hi > src', 'exact'], ['echo hi > nodir/x.txt', 'exact'], ['sort < fruit.txt > sorted.txt', 'exact'], ['grep ERROR app.log &> both.txt', 'exact'],
  ['cat < nope', 'exact'], ['echo a > x.txt; echo b >> x.txt; cat x.txt', 'exact'], ['echo hi | cat > out.txt', 'exact'],
  // find
  ['find src', 'sorted'], ['find . -name "*.c"', 'sorted'], ['find . -type d', 'sorted'], ['find . -type f -name "*.log"', 'sorted'], ['find logs -name "*.log"', 'sorted'],
  ['find . -iname "photo.jpg"', 'sorted'], ['find . -maxdepth 1 -type f -name "*.txt"', 'sorted'], ['find . -empty', 'sorted'], ['find src -mindepth 1 -type f', 'sorted'],
  ['find . -name "*.c" -not -path "*/old/*"', 'sorted'], ['find . -name "*.c" -o -name "*.log"', 'sorted'], ['find nope', 'sorted'], ['find . -name', 'sorted'],
  ['find . -type f -name "*.log" -exec grep -l ERROR {} \;', 'sorted'], ['find logs -name "*.log" -delete', 'sorted'], ['find . -path "*/deep/*"', 'sorted'],
  ['find . -name "*.c" | wc -l', 'exact'], ['find . -type f -empty -delete', 'sorted'], ['find . -name "*.c" -exec wc -l {} +', 'sorted'], ['find . -perm 644 -name "*.sh"', 'sorted'],
  // chmod and touch
  ['chmod +x deploy.sh', 'exact'], ['chmod 755 deploy.sh', 'exact'], ['chmod u+x deploy.sh', 'exact'], ['chmod go-r secret.txt', 'exact'], ['chmod 600 secret.txt', 'exact'],
  ['chmod a=r secret.txt', 'exact'], ['chmod u=rw,go= secret.txt', 'exact'], ['chmod -R go-rx src', 'exact'], ['chmod 640 secret.txt deploy.sh', 'exact'],
  ['chmod +w secret.txt', 'exact'], ['chmod -x deploy.sh', 'exact'], ['chmod 0700 tmp', 'exact'], ['chmod xyz deploy.sh', 'exact'], ['chmod 755 nope', 'exact'],
  ['chmod 755', 'exact'], ['chmod -v 700 deploy.sh', 'exact'], ['chmod g+w,o-r secret.txt', 'exact'], ['chmod u+x,g=u deploy.sh', 'exact'],
  ['chmod +x deploy.sh && ./deploy.sh', 'exact'], ['./deploy.sh', 'exact'], ['touch new.txt', 'exact'], ['touch src/new.c && ls -1 src', 'sorted'], ['touch nodir/x', 'exact'],
  ['chmod 000 secret.txt && cat secret.txt', 'exact'], ['chmod 500 tmp && touch tmp/x', 'exact'], ['chmod 644 secret.txt && ls -l secret.txt | cut -c1-10', 'exact'],
];

function makeReal(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'command-quest-real-'));
  for (const [p, c] of Object.entries(SPEC)) {
    const full = path.join(root, p);
    if (c === null) mkdirSync(full, { recursive: true });
    else { mkdirSync(path.dirname(full), { recursive: true }); writeFileSync(full, c); }
  }
  return root;
}
function snapReal(root: string): string[] {
  const out: string[] = [];
  const walk = (d: string, rel: string) => {
    for (const name of readdirSync(d).sort()) {
      const full = path.join(d, name), r = `${rel}/${name}`;
      // One descriptor for stat and read, so the file can't change between them; unreadable files are stat-only.
      let fd: number | undefined; try { fd = openSync(full, 'r'); } catch { fd = undefined; }
      try {
        const st = fd === undefined ? statSync(full) : fstatSync(fd), mode = (st.mode & 0o7777).toString(8).padStart(4, '0');
        if (st.isDirectory()) { out.push(`${r}/\t${mode}`); if ((st.mode & 0o500) === 0o500) walk(full, r); } else out.push(`${r}\t${mode}\t${(st.mode & 0o400) && fd !== undefined ? readFileSync(fd, 'utf8') : '?'}`);
      } finally { if (fd !== undefined) closeSync(fd); }
    }
  };
  walk(root, '');
  return out;
}
function unlock(d: string) {
  try { chmodSync(d, 0o755); } catch { /* gone */ }
  for (const name of readdirSync(d)) { const f = path.join(d, name); try { if (statSync(f).isDirectory()) { chmodSync(f, 0o755); unlock(f); } } catch { /* skip */ } }
}
const simSpec = () => Object.fromEntries(Object.entries(SPEC).map(([p, c]) => [`/w/${p}`, c]));
const sortLines = (s: string) => s.split('\n').filter(Boolean).sort().join('\n');

for (const [cmd, mode] of CASES) {
  test(`real vs simulated: ${cmd}`, { skip: !HAS_BASH }, () => {
    const root = makeReal();
    try {
      const r = spawnSync('bash', ['--norc', '--noprofile', '-c', `umask 022\n${cmd}`], {
        cwd: root, env: { PATH: '/usr/bin:/bin', HOME: root, LC_ALL: 'C', PWD: root }, encoding: 'utf8',
      });
      const realErr = r.stderr.split('\n').filter(Boolean).join('\n').replace(/^bash: line \d+: /gm, 'bash: ').replaceAll(root, '/w');
      const sim = Shell.fromSpec(simSpec(), '/w');
      sim.home = '/w';
      const s = sim.run(cmd);
      assert.equal(s.code, r.status, `exit status: real ${r.status}, sim ${s.code} (${s.stderr} | ${realErr})`);
      const simSnap = sim.fs.snapshot().filter((x) => x.startsWith('/w/') && !x.startsWith('/w/\t')).map((x) => x.slice(2).replace(/\t[^\t ]+ (\d{4})/, '\t$1'))
        .map((x) => { const [p2, m, ...c] = x.split('\t'); return c.length && !(parseInt(m, 8) & 0o400) ? `${p2}\t${m}\t?` : x; });
      // entries inside folders the owner can't open are not compared (real readdir can't see them either)
      const closed = simSnap.filter((x) => /\/\t\d{4}$/.test(x) && (parseInt(x.split('\t')[1], 8) & 0o500) !== 0o500).map((x) => x.split('\t')[0]);
      const real = snapReal(root);
      assert.deepEqual(simSnap.filter((x) => !closed.some((c) => x.startsWith(c) && x.split('\t')[0] !== c)), real, 'same files afterwards');
      assert.equal(s.stderr.split('\n')[0], realErr.split('\n')[0], 'same first error line');
      const realOut = r.stdout.replaceAll(root, '/w').replace(/\n$/, '');
      if (mode === 'exact') assert.equal(s.stdout, realOut, 'same output');
      else assert.equal(sortLines(s.stdout), sortLines(realOut), 'same output lines');
    } finally { unlock(root); rmSync(root, { recursive: true, force: true }); }
  });
}
