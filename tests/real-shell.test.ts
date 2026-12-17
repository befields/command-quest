// Differential test: run the same command lines in real bash + GNU coreutils (inside a fresh
// mktemp -d folder, LC_ALL=C) and in the simulation, and compare exit status, the files afterwards,
// the working directory, the error messages, and the names `ls` prints. Skipped where bash is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync, statSync, readFileSync, openSync, fstatSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Shell } from '../src/shell/shell.ts';

const HAS_BASH = spawnSync('bash', ['-c', 'true']).status === 0;
const SPEC: Record<string, string | null> = {
  'notes.txt': 'line one\n\nline three\n', '.secret': 'hidden\n', 'todo.txt': 'a\n',
  'docs/readme.md': '# hi\n', 'docs/plan.txt': 'plan\n', 'photos/cat.png': 'PNG', 'empty': null, 'out': null,
};

const CASES = [
  'ls', 'ls -a', 'ls -A', 'ls -1', 'ls docs', 'ls -a docs', 'ls nope', 'ls -d docs', 'ls -z', 'ls --all',
  'cd docs && pwd', 'cd nope', 'cd notes.txt', 'cd docs; cd -', 'cd a b',
  'mkdir -p p/s && cd p/s && cd .. && pwd', 'mkdir -p p/s && cd ./p/s/ && cd ../ && pwd', 'mkdir -p p/s && cd p && cd s && cd - && pwd',
  'cat notes.txt', 'cat -n notes.txt', 'cat -b notes.txt', 'cat -E notes.txt', 'cat docs', 'cat nope', 'cat -s notes.txt',
  'mkdir backup', 'mkdir docs', 'mkdir a/b', 'mkdir -p a/b/c', 'mkdir -p docs', 'mkdir -pv x/y',
  'cp notes.txt out', 'cp notes.txt out/', 'cp ./notes.txt ./out/', 'cp notes.txt copy.txt', 'cp docs out', 'cp -r docs out', 'cp -r docs newdocs',
  'cp -R docs/ out/', 'cp -a docs out', 'cp nope out', 'cp notes.txt', 'cp notes.txt nodir/', 'cp notes.txt notes.txt', 'cp -t out notes.txt todo.txt',
  'cp notes.txt todo.txt nodir', 'cp -n notes.txt todo.txt', 'cp -v notes.txt out', 'cp -r docs docs/inner',
  'mv todo.txt done.txt', 'mv todo.txt out/', 'mv docs out', 'mv nope x', 'mv docs docs/inner', 'mv -t out todo.txt notes.txt', 'mv -v todo.txt t2', 'mv todo.txt nodir/',
  'rm todo.txt', 'rm nope', 'rm -f nope', 'rm docs', 'rm -r docs', 'rm -rf docs', 'rm -d empty', 'rm -d docs', 'rm -v todo.txt', 'rm', 'rm -f', 'rm docs/*.txt', 'rm -r .',
  'rmdir empty', 'rmdir docs', 'rmdir notes.txt', 'rmdir nope', 'mkdir -p q/r/s && rmdir -p q/r/s',
  'echo *.txt', 'echo .s*', 'echo *.nope', 'echo "*.txt"', 'echo [dn]*', 'echo photos/c?t.png', "echo 'a  b' c\\ d",
  'mkdir b && cp notes.txt b/ && ls b', 'cd nope || pwd', 'false; ls docs', 'mkdir "my dir" && ls',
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
      // One descriptor for stat and read, so the file can't change between them.
      const fd = openSync(full, 'r');
      try {
        const st = fstatSync(fd), mode = (st.mode & 0o7777).toString(8).padStart(4, '0');
        if (st.isDirectory()) { out.push(`${r}/\t${mode}`); walk(full, r); } else out.push(`${r}\t${mode}\t${readFileSync(fd, 'utf8')}`);
      } finally { closeSync(fd); }
    }
  };
  walk(root, '');
  return out;
}
// Real cp copying a folder into itself creates the target, then walks the source in the file system's
// own directory order: if it meets the new folder first it stops with "into itself" before copying the
// files, otherwise after. That order changes from run to run, so only the status and error are compared.
const FILES_VARY = new Set(['cp -r docs docs/inner']);
const simSpec = () => Object.fromEntries(Object.entries(SPEC).map(([p, c]) => [`/w/${p}`, c]));
const words = (s: string) => s.split(/\s+/).filter(Boolean).sort();

for (const cmd of CASES) {
  test(`real vs simulated: ${cmd}`, { skip: !HAS_BASH }, () => {
    const root = makeReal();
    try {
      const marker = '__EZ_CWD__';
      const r = spawnSync('bash', ['--norc', '--noprofile', '-c', `umask 022\n${cmd}\nst=$?\necho "${marker}$PWD" >&2\nexit $st`], {
        cwd: root, env: { PATH: '/usr/bin:/bin', HOME: root, LC_ALL: 'C', PWD: root }, encoding: 'utf8',
      });
      const errLines = r.stderr.split('\n');
      const cwdLine = errLines.find((l) => l.startsWith(marker))!;
      const realCwd = path.relative(root, cwdLine.slice(marker.length));
      // Some GNU coreutils releases (9.7 on the CI runner) warn that cp -n is non-portable; 9.11 does not,
      // and the game follows the newer behaviour, so that one advisory line is not compared.
      const realErr = errLines.filter((l) => l && !l.startsWith(marker) && !/^cp: warning: behavior of -n is non-portable/.test(l)).join('\n').replace(/^bash: line \d+: /gm, 'bash: ').replaceAll(root, '/w');
      const sim = Shell.fromSpec(simSpec(), '/w');
      sim.home = '/w';
      const s = sim.run(cmd);
      assert.equal(s.code === 0, r.status === 0, `exit status: real ${r.status}, sim ${s.code} (${s.stderr} | ${realErr})`);
      if (r.status !== 0 && !/^bash: cd: -/.test(realErr)) assert.equal(s.code, r.status, 'same non-zero status');
      const simSnap = sim.fs.snapshot().filter((x) => x.startsWith('/w/') && !x.startsWith('/w/\t')).map((x) => x.slice(2).replace(/\t[^\t ]+ (\d{4})/, '\t$1'));
      if (!FILES_VARY.has(cmd)) assert.deepEqual(simSnap, snapReal(root), 'same files afterwards');
      assert.equal(path.relative('/w', sim.cwd), realCwd, 'same working directory');
      assert.equal(s.stderr.split('\n')[0], realErr.split('\n')[0], 'same first error line');
      const realOut = r.stdout.replaceAll(root, '/w').trimEnd();
      if (/^(ls|echo|cat|pwd|cd)|&& ls|; ls|&& pwd|-v /.test(cmd)) assert.deepEqual(words(s.stdout), words(realOut), 'same words printed');
    } finally { rmSync(root, { recursive: true, force: true }); }
  });
}

test('real coreutils version noted', { skip: !HAS_BASH }, () => {
  const v = execFileSync('/usr/bin/ls', ['--version'], { encoding: 'utf8' }).split('\n')[0];
  assert.match(v, /coreutils/);
});
