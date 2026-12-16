// The judge: equivalent commands win, wrong ones lose, with plain reasons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shell } from '../src/shell/shell.ts';
import { judge, tokenHit } from '../src/shell/judge.ts';

const SPEC = {
  '/tmp': null,
  '/home/op/notes.txt': 'notes\n',
  '/home/op/.secret': 'hidden\n',
  '/home/op/docs/readme.md': '# hi\n',
};
const sh = () => Shell.fromSpec(SPEC);
const win = (answer: string, goal: Parameters<typeof judge>[2], typed: string) => judge(sh(), answer, goal, typed).win;

test('hidden files: ls -a, ls -la, ls --all, ls -A all win; ls loses', () => {
  for (const t of ['ls -a', 'ls -la', 'ls --all', 'ls -A', 'ls -al', 'ls -a .', 'ls -a ~', 'ls -a /home/op', 'ls --almost-all']) assert.ok(win('ls -a', { output: 'list' }, t), t);
  const v = judge(sh(), 'ls -a', { output: 'list' }, 'ls');
  assert.ok(!v.win); assert.match(v.reason, /hidden files start with a dot/);
  assert.ok(!win('ls -a', { output: 'list' }, 'ls -a docs'));
});

test('long format required when asked', () => {
  assert.ok(win('ls -la', { output: 'list', long: true }, 'ls -l -a'));
  assert.ok(win('ls -la', { output: 'list', long: true }, 'ls -lah'));
  assert.ok(!win('ls -la', { output: 'list', long: true }, 'ls -a'));
  assert.ok(!win('ls -la', { output: 'list', long: true }, 'ls -l'));
});

test('plain listing accepts extra hidden files but not another folder', () => {
  assert.ok(win('ls', { output: 'list' }, 'ls -a'));
  assert.ok(win('ls', { output: 'list' }, 'ls -l'));
  assert.ok(!win('ls', { output: 'list' }, 'ls docs'));
  assert.ok(!win('ls', { output: 'list' }, 'pwd'));
});

test('cp forms are equal by result', () => {
  for (const t of ['cp notes.txt /tmp', 'cp ./notes.txt /tmp/', 'cp notes.txt /tmp/notes.txt', 'cp ~/notes.txt /tmp', 'cp -t /tmp notes.txt', 'cp -v notes.txt /tmp', 'cp *.txt /tmp']) assert.ok(win('cp notes.txt /tmp', { output: 'none' }, t), t);
  assert.ok(!win('cp notes.txt /tmp', { output: 'none' }, 'cp notes.txt /tmp/other.txt'));
  assert.ok(!win('cp notes.txt /tmp', { output: 'none' }, 'mv notes.txt /tmp'), 'mv loses the original');
  const v = judge(sh(), 'cp notes.txt /tmp', { output: 'none' }, 'cp notes.txt /tmpp/');
  assert.ok(!v.win); assert.match(v.reason, /exit status 1/);
});

test('extra changes lose', () => {
  const v = judge(sh(), 'mkdir backup', { output: 'none' }, 'mkdir backup extra');
  assert.ok(!v.win); assert.match(v.reason, /unexpected \/home\/op\/extra/);
});

test('cwd goals', () => {
  for (const t of ['cd docs', 'cd docs/', 'cd ./docs', 'cd ~/docs', 'cd /home/op/docs', 'cd ~/docs && pwd']) assert.ok(win('cd docs', { output: 'none' }, t), t);
  assert.ok(!win('cd docs', { output: 'none' }, 'ls docs'));
});

test('show and where goals', () => {
  assert.ok(win('cat notes.txt', { output: 'show' }, 'cat -n ./notes.txt'));
  assert.ok(!win('cat notes.txt', { output: 'show' }, 'cat .secret'));
  assert.ok(win('pwd', { output: 'where' }, 'pwd -P'));
  assert.ok(win('pwd', { output: 'where' }, 'echo hi; pwd'));
  assert.ok(!win('pwd', { output: 'where' }, 'echo /home/op'));
  assert.ok(!win('pwd', { output: 'where' }, ''));
});

test('a failing command loses even if the result looks right', () => {
  assert.ok(!win('ls', { output: 'list' }, 'ls; ls nope'));
});

test('token hits for typing feedback', () => {
  const s = sh();
  assert.ok(tokenHit(s, ['cp'], 'cp'));
  assert.ok(!tokenHit(s, ['cp'], 'mv'));
  assert.ok(tokenHit(s, ['cp'], 'cp notes.txt'));
  assert.ok(tokenHit(s, ['cp'], 'cp notes.txt copy.txt'), 'a new name in an existing folder counts for cp');
  assert.ok(!tokenHit(s, ['cp'], 'cp notes.txt nodir/copy.txt'));
  assert.ok(tokenHit(s, ['cat'], 'cat notes.txt'));
  assert.ok(!tokenHit(s, ['cat'], 'cat notez.txt'));
  assert.ok(tokenHit(s, ['ls'], 'ls -la'));
  assert.ok(!tokenHit(s, ['ls'], 'ls -q'));
  assert.ok(tokenHit(s, ['cd', 'ls'], 'cd docs && ls'));
  assert.ok(tokenHit(s, ['cat'], 'cat ~/notes.txt'));
  assert.ok(tokenHit(s, ['cat'], 'cat *.txt'));
});
