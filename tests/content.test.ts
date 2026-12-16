// World 1 content: every listed answer wins from the state it is asked in, the chain of reference
// answers runs cleanly through each level, and obvious wrong answers lose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shell } from '../src/shell/shell.ts';
import { judge } from '../src/shell/judge.ts';
import { WORLD1, roundSeconds, TIMER, EASY_FACTOR } from '../src/game/world1.ts';

const WRONG = ['', 'ls nope', 'sl', 'rm -rf ~', 'cd /', 'echo hi'];

for (const level of WORLD1.levels) {
  test(`${level.name}: every accepted answer wins, wrong answers lose`, () => {
    let state = Shell.fromSpec(level.fs, level.cwd);
    for (const enemy of level.enemies) for (const round of enemy.rounds) for (const c of round) {
      assert.ok(c.answers.length >= 3, `${c.id}: at least three accepted forms to show after a death`);
      assert.ok(c.man.length >= 1 && c.pattern && c.explain, `${c.id}: man line, pattern and explanation`);
      for (const a of c.answers) {
        const v = judge(state, c.answers[0], c.goal, a);
        assert.ok(v.win, `${c.id}: "${a}" should win (${v.reason}) ${v.result.stderr}`);
      }
      for (const w of WRONG) {
        if (c.answers.includes(w)) continue;
        assert.ok(!judge(state, c.answers[0], c.goal, w).win, `${c.id}: "${w}" should lose`);
      }
      state = judge(state, c.answers[0], c.goal, c.answers[0]).expected;
    }
  });
}

test('timer: starts at 8 s, shrinks per level, floor 4 s; Easy is longer', () => {
  const secs = WORLD1.levels.map((l) => l.seconds);
  assert.equal(secs[0], TIMER.start);
  for (let i = 1; i < secs.length; i++) assert.ok(secs[i] < secs[i - 1]);
  assert.ok(secs.every((s) => s >= TIMER.floor));
  assert.equal(roundSeconds(WORLD1.levels[0], 1, false), 8);
  assert.equal(roundSeconds(WORLD1.levels[0], 1, true), 8 * EASY_FACTOR);
  const boss = WORLD1.levels[3];
  assert.ok(boss.enemies[0].rounds.every((r) => r.length >= 2 && r.length <= 3), 'boss rounds have 2-3 commands');
});

test('tiers move from 1 to 4 across the world', () => {
  const tiers = WORLD1.levels.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().map((c) => c.tier)));
  assert.equal(tiers[0], 1); assert.ok(tiers.includes(2) && tiers.includes(3) && tiers.includes(4));
  assert.equal(WORLD1.levels[0].enemies[0].rounds[0][0].prompt, 'Type: pwd');
});

test('World 1 uses ls, cd, pwd, cat, cp, mv, mkdir, rm', () => {
  const used = new Set(WORLD1.levels.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().flatMap((c) => c.commands))));
  for (const k of ['ls', 'cd', 'pwd', 'cat', 'cp', 'mv', 'mkdir', 'rm']) assert.ok(used.has(k), k);
});
