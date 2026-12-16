// Content of every world: every listed answer wins from the state it is asked in, the chain of
// reference answers runs cleanly through each level, obvious wrong answers lose, each world has
// three levels and a boss, and the timers shrink level by level.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shell } from '../src/shell/shell.ts';
import { judge } from '../src/shell/judge.ts';
import { roundSeconds, TIMER, EASY_FACTOR } from '../src/game/types.ts';
import { WORLDS } from '../src/game/worlds.ts';
import { WORLD1 } from '../src/game/world1.ts';
import { ENEMY_BUILDERS } from '../src/render/enemies.ts';

const WRONG = ['', 'ls nope', 'sl', 'rm -rf ~', 'cd /', 'echo hi'];
const W1_KINDS = ['echo', 'fog', 'letter', 'signpost', 'dust', 'stair', 'dotghost', 'scroll', 'fragile', 'wraith', 'root', 'keyhole', 'mimic', 'mole', 'drake', 'hollow', 'gremlin', 'blobling', 'logblob'];

for (const world of WORLDS) {
  for (const level of world.levels) {
    test(`World ${world.n} ${level.name}: every accepted answer wins, wrong answers lose`, () => {
      let state = Shell.fromSpec(level.fs, level.cwd, level.system);
      for (const enemy of level.enemies) for (const round of enemy.rounds) for (const c of round) {
        assert.ok(c.answers.length >= 3, `${c.id}: at least three accepted forms to show after a death`);
        assert.equal(new Set(c.answers).size, c.answers.length, `${c.id}: no repeated answers`);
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

  test(`World ${world.n}: shape (three levels and a boss, unique ids, timers shrink, models exist)`, () => {
    assert.equal(world.levels.length, 4, 'three levels and a boss');
    assert.ok(world.levels[3].boss && !world.levels.slice(0, 3).some((l) => l.boss));
    const boss = world.levels[3];
    assert.equal(boss.enemies.length, 1, 'the boss level is one enemy');
    assert.ok(boss.enemies[0].rounds.length >= 2 && boss.enemies[0].rounds.every((r) => r.length >= 2 && r.length <= 3), 'boss: two or more rounds of 2-3 commands');
    for (let i = 0; i < 3; i++) assert.ok(world.levels[i].enemies.length >= 5 && world.levels[i].enemies.length <= 7, `level ${i + 1}: 5-7 enemies`);
    const secs = world.levels.map((l) => l.seconds);
    for (let i = 1; i < secs.length; i++) assert.ok(secs[i] < secs[i - 1], 'timers shrink');
    assert.ok(secs.every((s) => s >= TIMER.floor));
    const ids = world.levels.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().map((c) => c.id)));
    assert.equal(new Set(ids).size, ids.length, 'challenge ids unique in the world');
    for (const l of world.levels) for (const e of l.enemies) assert.ok(W1_KINDS.includes(e.kind) || ENEMY_BUILDERS[e.kind], `${e.name}: a model for kind ${e.kind}`);
    for (const l of world.levels) for (const p of l.pickups) assert.ok(p.before >= 0 && p.before < l.enemies.length, `${l.id}: pickup before an enemy that exists`);
    assert.ok(world.clear.title && world.clear.text && world.free.hint && world.free.note && world.tagline);
  });
}

test('challenge ids and level ids are unique across worlds', () => {
  const ids = WORLDS.flatMap((w) => w.levels.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().map((c) => c.id))));
  assert.equal(new Set(ids).size, ids.length);
  const lids = WORLDS.flatMap((w) => w.levels.map((l) => l.id));
  assert.equal(new Set(lids).size, lids.length);
});

test('World 1 timer: starts at 8 s, floor 4 s; Easy is longer', () => {
  assert.equal(WORLD1.levels[0].seconds, TIMER.start);
  assert.equal(roundSeconds(WORLD1.levels[0], 1, false), 8);
  assert.equal(roundSeconds(WORLD1.levels[0], 1, true), 8 * EASY_FACTOR);
});

test('tiers move from 1 to 4 across each world', () => {
  for (const w of WORLDS) {
    const tiers = w.levels.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().map((c) => c.tier)));
    assert.equal(tiers[0], 1, `World ${w.n} opens with a Type: prompt`);
    assert.ok(tiers.includes(2) && tiers.includes(3) && tiers.includes(4), `World ${w.n} uses every tier`);
  }
  assert.equal(WORLD1.levels[0].enemies[0].rounds[0][0].prompt, 'Type: pwd');
});

test('each world teaches its commands', () => {
  const want: Record<number, string[]> = {
    1: ['ls', 'cd', 'pwd', 'cat', 'cp', 'mv', 'mkdir', 'rm'],
    2: ['grep', 'sort', 'uniq', 'wc', 'head', 'tail', 'cut'],
    3: ['chmod', 'chown', 'sudo'],
    4: ['find', 'grep'],
    5: ['systemctl', 'dnf', 'sudo'],
  };
  for (const w of WORLDS) {
    const used = new Set(w.levels.flatMap((l) => l.enemies.flatMap((e) => e.rounds.flat().flatMap((c) => c.commands))));
    for (const k of want[w.n]) assert.ok(used.has(k), `World ${w.n} uses ${k}`);
  }
});
