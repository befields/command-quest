// Unit tests for the simulated shell: parsing, expansion and every World 1 command.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shell } from '../src/shell/shell.ts';
import { parse } from '../src/shell/parse.ts';

const SPEC = {
  '/tmp': null,
  '/home/op/notes.txt': 'line one\n\nline three\n',
  '/home/op/.secret': 'hidden\n',
  '/home/op/.profile': 'x\n',
  '/home/op/docs/readme.md': '# hi\n',
  '/home/op/docs/plan.txt': 'plan\n',
  '/home/op/photos/cat.png': 'PNG',
  '/home/op/empty': null,
  '/var/log/app.log': 'log\n',
};
const sh = () => Shell.fromSpec(SPEC);
const has = (s: Shell, p: string) => s.fs.get(p.split('/').filter(Boolean)) !== undefined;
const content = (s: Shell, p: string) => { const n = s.fs.get(p.split('/').filter(Boolean)); return n && n.kind === 'file' ? n.content : undefined; };
const listed = (r: ReturnType<Shell['run']>) => r.effects.filter((e) => e.kind === 'list').flatMap((e) => (e.kind === 'list' ? e.names : []));

test('parse: quotes, escapes, operators', () => {
  assert.equal(parse(`echo 'a b' "c d" e\\ f`).steps[0].cmd.cmds[0].words.length, 4);
  assert.equal(parse('ls | sort | head -1 > out.txt').steps[0].cmd.cmds.length, 3);
  assert.throws(() => parse('ls |'));
  assert.throws(() => parse('ls >'));
  assert.equal(parse('ls; pwd && cd || ls').steps.length, 4);
  assert.throws(() => parse("echo 'oops"));
  assert.throws(() => parse('ls &&'));
  assert.throws(() => parse('&& ls'));
});

test('pipes and redirection run; background jobs are refused with a friendly message', () => {
  const s = sh();
  assert.equal(s.run('ls | wc -l').stdout, String(s.run('ls -1').stdout.split('\n').length));
  assert.equal(s.run('echo hi > x').code, 0); assert.equal(s.run('cat x').stdout, 'hi');
  const r = sh().run('ls &');
  assert.equal(r.code, 2); assert.match(r.stderr, /Background jobs/);
});

test('pwd and cd', () => {
  const s = sh();
  assert.equal(s.run('pwd').stdout, '/home/op');
  assert.equal(s.run('pwd -P').code, 0);
  assert.equal(s.run('cd docs').code, 0); assert.equal(s.cwd, '/home/op/docs');
  s.run('cd ..'); assert.equal(s.cwd, '/home/op');
  s.run('cd /var/log'); assert.equal(s.cwd, '/var/log');
  const r = s.run('cd -'); assert.equal(s.cwd, '/home/op'); assert.equal(r.stdout, '/home/op');
  s.run('cd /tmp'); s.run('cd'); assert.equal(s.cwd, '/home/op');
  s.run('cd ~/docs'); assert.equal(s.cwd, '/home/op/docs');
  s.run('cd ~'); assert.equal(s.cwd, '/home/op');
  assert.equal(s.run('cd nope').stderr, 'bash: cd: nope: No such file or directory');
  assert.equal(s.run('cd notes.txt').stderr, 'bash: cd: notes.txt: Not a directory');
  assert.equal(s.run('cd a b').stderr, 'bash: cd: too many arguments');
  assert.equal(s.run('cd -x').code, 2);
  assert.equal(sh().run('cd -').stderr, 'bash: cd: OLDPWD not set');
  s.run('cd /'); s.run('cd ..'); assert.equal(s.cwd, '/');
});

test('ls: hidden files, long format, options', () => {
  assert.deepEqual(listed(sh().run('ls')), ['docs', 'empty', 'notes.txt', 'photos']);
  assert.deepEqual(listed(sh().run('ls -a')), ['.', '..', 'docs', 'empty', 'notes.txt', 'photos', '.profile', '.secret']);
  assert.ok(!listed(sh().run('ls -A')).includes('.'));
  assert.ok(listed(sh().run('ls --all')).includes('.secret'));
  assert.ok(listed(sh().run('ls --almost')).includes('.secret'), 'unique long-option prefix');
  const l = sh().run('ls -la');
  assert.match(l.stdout, /^total \d+/); assert.match(l.stdout, /-rw-r--r-- 1 op op/); assert.match(l.stdout, /drwxr-xr-x/);
  assert.ok(l.effects.every((e) => e.kind !== 'list' || e.long));
  assert.equal(sh().run('ls -F').stdout.includes('docs/'), true);
  assert.equal(sh().run('ls -1').stdout.split('\n').length, 4);
  assert.deepEqual(listed(sh().run('ls docs')), ['plan.txt', 'readme.md']);
  assert.deepEqual(listed(sh().run('ls -r docs')), ['readme.md', 'plan.txt']);
  assert.equal(sh().run('ls -d docs').stdout, 'docs');
  assert.match(sh().run('ls -R').stdout, /\.\/docs:/);
  assert.equal(sh().run('ls notes.txt').stdout, 'notes.txt');
  const m = sh().run('ls nope docs');
  assert.equal(m.code, 2); assert.equal(m.lines[0].text, "ls: cannot access 'nope': No such file or directory");
  const bad = sh().run('ls -z');
  assert.equal(bad.code, 2); assert.equal(bad.lines[0].text, "ls: invalid option -- 'z'");
  assert.equal(sh().run('ls --nope').lines[0].text, "ls: unrecognized option '--nope'");
  assert.equal(sh().run('ls -- -a').code, 2, '-- ends options');
});

test('cat', () => {
  assert.equal(sh().run('cat notes.txt').stdout, 'line one\n\nline three');
  assert.equal(sh().run('cat -n notes.txt').stdout.split('\n')[2], '     3\tline three');
  assert.equal(sh().run('cat -b notes.txt').stdout.split('\n')[2], '     2\tline three');
  assert.equal(sh().run('cat -E .secret').stdout, 'hidden$');
  const r = sh().run('cat docs');
  assert.equal(r.code, 1); assert.equal(r.stderr, 'cat: docs: Is a directory');
  assert.equal(sh().run('cat nope').stderr, 'cat: nope: No such file or directory');
  assert.equal(sh().run('cat').code, 1);
});

test('mkdir', () => {
  const s = sh();
  assert.equal(s.run('mkdir backup').code, 0); assert.ok(has(s, '/home/op/backup'));
  assert.equal(s.run('mkdir backup').stderr, "mkdir: cannot create directory 'backup': File exists");
  assert.equal(s.run('mkdir -p backup').code, 0);
  assert.equal(s.run('mkdir a/b/c').stderr, "mkdir: cannot create directory 'a/b/c': No such file or directory");
  assert.equal(s.run('mkdir -p a/b/c').code, 0); assert.ok(has(s, '/home/op/a/b/c'));
  assert.equal(s.run('mkdir -pv x/y').stdout, "mkdir: created directory 'x'\nmkdir: created directory 'x/y'");
  assert.equal(s.run('mkdir').code, 1);
  assert.equal(s.run('mkdir one two').code, 0); assert.ok(has(s, '/home/op/one') && has(s, '/home/op/two'));
});

test('cp', () => {
  const s = sh();
  assert.equal(s.run('cp notes.txt /tmp').code, 0); assert.equal(content(s, '/tmp/notes.txt'), 'line one\n\nline three\n');
  const a = sh(); a.run('cp notes.txt /tmp'); const b = sh(); b.run('cp ./notes.txt /tmp/');
  assert.deepEqual(a.fs.snapshot(), b.fs.snapshot(), 'cp notes.txt /tmp equals cp ./notes.txt /tmp/');
  assert.equal(s.run('cp notes.txt copy.txt').code, 0); assert.ok(has(s, '/home/op/copy.txt'));
  const d = sh().run('cp docs /tmp');
  assert.equal(d.code, 1); assert.equal(d.stderr, "cp: -r not specified; omitting directory 'docs'");
  const r = sh(); assert.equal(r.run('cp -r docs /tmp').code, 0); assert.ok(has(r, '/tmp/docs/readme.md'));
  const n = sh(); assert.equal(n.run('cp -r docs newdocs').code, 0); assert.ok(has(n, '/home/op/newdocs/plan.txt'));
  const t = sh(); assert.equal(t.run('cp -t /tmp notes.txt .secret').code, 0); assert.ok(has(t, '/tmp/.secret'));
  assert.equal(sh().run('cp notes.txt nodir/').stderr, "cp: cannot create regular file 'nodir/': Not a directory");
  assert.equal(sh().run('cp nope /tmp').stderr, "cp: cannot stat 'nope': No such file or directory");
  assert.equal(sh().run('cp notes.txt').stderr.split('\n')[0], "cp: missing destination file operand after 'notes.txt'");
  assert.equal(sh().run('cp notes.txt .secret notes2').stderr, "cp: target 'notes2': No such file or directory");
  assert.equal(sh().run('cp notes.txt notes.txt').stderr, "cp: 'notes.txt' and 'notes.txt' are the same file");
  assert.match(sh().run('cp -r docs docs/sub').stderr, /into itself/);
  assert.equal(sh().run('cp -v notes.txt /tmp').stdout, "'notes.txt' -> '/tmp/notes.txt'");
  const c = sh(); c.run('cp notes.txt .secret'); assert.equal(content(c, '/home/op/.secret'), 'line one\n\nline three\n', 'overwrites');
  const nc = sh(); nc.run('cp -n notes.txt .secret'); assert.equal(content(nc, '/home/op/.secret'), 'hidden\n', '-n keeps the target');
});

test('mv', () => {
  const s = sh();
  assert.equal(s.run('mv notes.txt done.txt').code, 0); assert.ok(!has(s, '/home/op/notes.txt') && has(s, '/home/op/done.txt'));
  assert.equal(s.run('mv done.txt docs/').code, 0); assert.ok(has(s, '/home/op/docs/done.txt'));
  assert.equal(s.run('mv docs /tmp').code, 0); assert.ok(has(s, '/tmp/docs/readme.md'), 'directories move without -r');
  assert.equal(sh().run('mv nope x').stderr, "mv: cannot stat 'nope': No such file or directory");
  assert.match(sh().run('mv docs docs/inner').stderr, /subdirectory of itself/);
  const c = sh(); c.run('cd docs'); c.run('mv /home/op/docs /tmp/d2'); assert.equal(c.cwd, '/tmp/d2', 'cwd follows a moved folder');
  const t = sh(); assert.equal(t.run('mv -t docs notes.txt .secret').code, 0); assert.ok(has(t, '/home/op/docs/.secret'));
  assert.equal(sh().run('mv -v notes.txt n.txt').stdout, "renamed 'notes.txt' -> 'n.txt'");
});

test('rm and rmdir', () => {
  const s = sh();
  assert.equal(s.run('rm notes.txt').code, 0); assert.ok(!has(s, '/home/op/notes.txt'));
  assert.equal(s.run('rm notes.txt').stderr, "rm: cannot remove 'notes.txt': No such file or directory");
  assert.equal(s.run('rm -f notes.txt').code, 0, '-f ignores missing files');
  assert.equal(s.run('rm docs').stderr, "rm: cannot remove 'docs': Is a directory");
  assert.equal(s.run('rm -d docs').stderr, "rm: cannot remove 'docs': Directory not empty");
  assert.equal(s.run('rm -d empty').code, 0);
  assert.equal(s.run('rm -r docs').code, 0); assert.ok(!has(s, '/home/op/docs'));
  assert.equal(s.run('rm').code, 1); assert.equal(s.run('rm -f').code, 0);
  assert.match(sh().run('rm -rf /').stderr, /dangerous/);
  assert.match(sh().run('rm -r .').stderr, /refusing/);
  assert.equal(sh().run('rm -v notes.txt').stdout, "removed 'notes.txt'");
  const r = sh();
  assert.equal(r.run('rmdir docs').stderr, "rmdir: failed to remove 'docs': Directory not empty");
  assert.equal(r.run('rmdir empty').code, 0); assert.ok(!has(r, '/home/op/empty'));
  assert.equal(r.run('rmdir notes.txt').stderr, "rmdir: failed to remove 'notes.txt': Not a directory");
  const p = sh(); p.run('mkdir -p a/b/c'); assert.equal(p.run('rmdir -p a/b/c').code, 0); assert.ok(!has(p, '/home/op/a'));
});

test('expansion: tilde, variables, globs, quotes', () => {
  const s = sh();
  assert.equal(s.run('echo ~').stdout, '/home/op');
  assert.equal(s.run("echo '~'").stdout, '~');
  assert.equal(s.run('echo $HOME "$PWD"').stdout, '/home/op /home/op');
  assert.equal(s.run("echo '$HOME'").stdout, '$HOME');
  assert.equal(s.run('echo docs/*').stdout, 'docs/plan.txt docs/readme.md');
  assert.equal(s.run('echo *.txt').stdout, 'notes.txt');
  assert.equal(s.run('echo .s*').stdout, '.secret');
  assert.ok(!s.run('echo *').stdout.includes('.secret'), '* skips dot names');
  assert.equal(s.run('echo *.nope').stdout, '*.nope', 'unmatched glob stays as typed');
  assert.equal(s.run('echo "*.txt"').stdout, '*.txt');
  assert.equal(s.run('echo photos/c?t.png').stdout, 'photos/cat.png');
  assert.equal(s.run('echo [dn]*').stdout, 'docs notes.txt');
  const g = sh(); assert.equal(g.run('rm docs/*.txt').code, 0); assert.ok(!has(g, '/home/op/docs/plan.txt') && has(g, '/home/op/docs/readme.md'));
  const q = sh(); q.run('mkdir "my folder"'); assert.ok(has(q, '/home/op/my folder'));
  q.run('cd my\\ folder'); assert.equal(q.cwd, '/home/op/my folder');
});

test('command lists: ; && ||', () => {
  const s = sh();
  assert.equal(s.run('cd nope && pwd').stdout, '');
  assert.equal(s.run('cd nope || pwd').stdout, '/home/op');
  assert.equal(s.run('cd nope; pwd').stdout, '/home/op');
  const r = s.run('mkdir b && cp notes.txt b/ && ls b');
  assert.equal(r.code, 0); assert.equal(r.stdout, 'notes.txt');
  assert.equal(s.run('false || true').code, 0);
});

test('unknown and later-world commands', () => {
  assert.equal(sh().run('sl').stderr, 'bash: sl: command not found');
  assert.equal(sh().run('sl').code, 127);
  assert.match(sh().run('vim notes.txt').stderr, /doesn't simulate/);
});

test('clone is independent', () => {
  const a = sh(); const b = a.clone();
  b.run('rm notes.txt'); b.run('cd docs');
  assert.ok(has(a, '/home/op/notes.txt')); assert.equal(a.cwd, '/home/op');
});
