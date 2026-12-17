// The learning standard in content: retries with other names and a new order still teach the same
// thing (every variant of every level is a working level), the answers shown after a second miss are
// standard forms, every world has its learning objectives, "you can now" lines and a cheat sheet, the
// teaching end screen covers misses, and the Red Hat edition's World 5 speaks DNF 4 like RHEL 10.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Shell } from '../src/shell/shell.ts';
import { judge } from '../src/shell/judge.ts';
import { setDistro, isRhel } from '../src/shell/system.ts';
import { WORLDS } from '../src/game/worlds.ts';
import { WORLD1 } from '../src/game/world1.ts';
import { variantCount, variantLevel, renamer, rng, stateBefore, shownAnswers } from '../src/game/variant.ts';
import type { Level } from '../src/game/types.ts';

const WRONG = ['', 'ls nope', 'sl', 'echo hi'];
const challenges = (l: Level) => l.enemies.flatMap((e) => e.rounds.flat());

/** Runs a level's chain: every answer wins where it is asked, wrong ones lose. */
function playable(level: Level, label: string) {
  let state = Shell.fromSpec(level.fs, level.cwd, level.system);
  for (const c of challenges(level)) {
    for (const a of c.answers) {
      const v = judge(state, c.answers[0], c.goal, a);
      assert.ok(v.win, `${label} ${c.id}: "${a}" should win (${v.reason}) ${v.result.stderr}`);
    }
    for (const w of WRONG) if (!c.answers.includes(w)) assert.ok(!judge(state, c.answers[0], c.goal, w).win, `${label} ${c.id}: "${w}" should lose`);
    state = judge(state, c.answers[0], c.goal, c.answers[0]).expected;
  }
}

for (const world of WORLDS) {
  for (const level of world.levels) {
    test(`World ${world.n} ${level.name}: every variant and shuffle is a working level`, () => {
      const n = variantCount(level);
      if (!level.boss || level.vary) assert.ok(n >= 3 || (level.shuffle?.length ?? 0) > 0, `${level.id}: retries change names or order`);
      for (let k = 0; k < n; k++) for (const seed of [1, 2, 3]) playable(variantLevel(level, k, rng(seed * 31 + k)), `${level.id} v${k} s${seed}`);
      // the alternative names never collide with names already in the level
      const original = new Set(Object.keys(level.fs).flatMap((p) => p.split('/')).filter(Boolean));
      for (const [name, alts] of Object.entries(level.vary ?? {})) {
        assert.equal(alts[0], name, `${level.id}: variant 0 of ${name} is the name as written`);
        for (const a of alts.slice(1)) assert.ok(!original.has(a), `${level.id}: ${a} (for ${name}) is already a name in the level`);
      }
      // a shuffle only moves enemies within a group, and keeps every enemy
      for (const g of level.shuffle ?? []) for (const i of g) assert.ok(i >= 0 && i < level.enemies.length, `${level.id}: shuffle index ${i}`);
      const ids = (l: Level) => challenges(l).map((c) => c.id).sort().join();
      assert.equal(ids(variantLevel(level, 1 % n, rng(9))), ids(level));
    });
  }
}

test('a retry really looks different: other names in the prompts and files', () => {
  for (const world of WORLDS) for (const level of world.levels) {
    if (!level.vary) continue;
    const a = challenges(level).map((c) => c.prompt).join('|') + Object.keys(level.fs).join('|');
    const b = challenges(variantLevel(level, 1)).map((c) => c.prompt).join('|') + Object.keys(variantLevel(level, 1).fs).join('|');
    assert.notEqual(a, b, `${level.id}: variant 1 changes something the player sees`);
  }
  assert.equal(renamer({ old: ['old', 'unused'] }, 1)('mv <old> <new> old/'), 'mv <old> <new> unused/');
  assert.equal(renamer({ notes: ['notes', 'memo'] }, 1)('cat notes-old xnotes notes/ notes'), 'cat notes-old xnotes memo/ memo');
  assert.equal(renamer({ 'a.example.lab': ['a.example.lab', 'b.example.lab'] }, 1)("grep -rl 'a\\.example\\.lab' a.example.lab"), "grep -rl 'b\\.example\\.lab' b.example.lab");
  assert.equal(renamer({ 'notes.txt': ['notes.txt', 'memo.txt'] }, 1)('cp notes.txt backup/notes.txt'), 'cp memo.txt backup/memo.txt');
});

test('a shuffle changes the order for some seeds and keeps it for variant 0 with no random', () => {
  for (const world of WORLDS) for (const level of world.levels) {
    if (!level.shuffle) continue;
    assert.deepEqual(variantLevel(level, 0).enemies.map((e) => e.name), level.enemies.map((e) => e.name));
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => variantLevel(level, 0, rng(s)).enemies.map((e) => e.name).join()));
    assert.ok(orders.size > 1, `${level.id}: some seed changes the order`);
  }
});

test('comebacks, review rounds and the final can start any challenge from its own state', () => {
  for (const world of WORLDS) for (const level of world.levels) for (const c of challenges(level)) {
    for (let k = 0; k < variantCount(level); k++) {
      const st = stateBefore(variantLevel(level, k), c.id);
      const v = judge(st.shell, st.challenge.answers[0], st.challenge.goal, st.challenge.answers[0]);
      assert.ok(v.win, `${c.id} v${k}: the reference answer wins from its own state`);
    }
  }
});

test('the answers shown after a second miss are standard forms', () => {
  for (const world of WORLDS) for (const level of world.levels) for (const c of challenges(level)) {
    const shown = shownAnswers(c);
    assert.ok(shown.length >= 1 && shown.length <= 3, `${c.id}: one to three shown`);
    for (const a of shown) assert.ok(!/(^| )cd -( |$)/.test(a), `${c.id}: "cd -" is never shown as the answer`);
  }
  const up = challenges(WORLD1.levels[0]).find((c) => /up one folder/.test(c.prompt))!;
  assert.ok(up, 'World 1 asks to go up one folder');
  assert.deepEqual(shownAnswers(up), ['cd ..', 'cd ../']);
  // "up one" is not "home" or "back": from two levels down those lose by their effect
  const st = stateBefore(WORLD1.levels[0], up.id);
  for (const w of ['cd ~', 'cd', 'cd -', 'cd /']) assert.ok(!judge(st.shell, up.answers[0], up.goal, w).win, `"${w}" is not up one folder`);
});

test('every world states 2-3 objectives, "you can now" lines and a cheat sheet', () => {
  for (const w of WORLDS) {
    assert.ok(w.learn.length >= 2 && w.learn.length <= 3, `World ${w.n}: 2-3 objectives`);
    assert.ok(w.canNow.length >= 2, `World ${w.n}: you-can-now lines`);
    const used = new Set(w.levels.flatMap((l) => challenges(l).flatMap((c) => c.commands)));
    for (const line of w.canNow) assert.ok(line.cmds.some((c) => used.has(c)), `World ${w.n}: "${line.text}" is about commands the world uses`);
    assert.ok(w.cheat.length >= 5, `World ${w.n}: cheat sheet`);
    for (const [form, what] of w.cheat) assert.ok(form.trim() && what.trim(), `World ${w.n}: cheat entry`);
  }
});

test('Red Hat edition: World 5 on RHEL 10 speaks DNF 4', () => {
  setDistro('rhel');
  try {
    assert.ok(isRhel());
    const s = Shell.fromSpec({}, '/home/op', { installed: ['httpd'] });
    const need = s.run('dnf install nginx');
    assert.equal(need.code, 1);
    assert.equal(need.stderr, 'Error: This command has to be run with superuser privileges (under the root user on most systems).');
    const ins = s.run('sudo dnf install -y nginx');
    assert.equal(ins.code, 0);
    assert.match(ins.stdout, /^Last metadata expiration check:/m);
    assert.match(ins.stdout, /^Dependencies resolved\.$/m);
    assert.match(ins.stdout, /^Installing:$/m);
    assert.match(ins.stdout, /nginx\s+x86_64\s+\S+\.el10\s+rhel-10-for-x86_64-appstream-rpms/);
    assert.match(ins.stdout, /^Transaction Summary$/m);
    assert.match(ins.stdout, /^Install\s+1 Package$/m);
    assert.match(ins.stdout, /^Complete!$/m);
    assert.match(s.run('sudo dnf install -y nginx').stdout, /^Package nginx-\S+\.el10\.x86_64 is already installed\.$/m);
    const miss = s.run('sudo dnf install -y nosuchpkg');
    assert.equal(miss.code, 1);
    assert.match(miss.stdout + miss.stderr, /No match for argument: nosuchpkg/);
    assert.match(miss.stderr, /Error: Unable to find a match: nosuchpkg/);
    const rmMissing = s.run('sudo dnf remove -y nosuchpkg');
    assert.equal(rmMissing.code, 0);
    assert.match(rmMissing.stdout + rmMissing.stderr, /No packages marked for removal\./);
    const list = s.run('dnf list installed httpd');
    assert.equal(list.code, 0);
    assert.match(list.stdout, /^Installed Packages$/m);
    assert.match(list.stdout, /^httpd\.x86_64\s+\S+\.el10\s+@rhel-10-for-x86_64-appstream-rpms$/m);
    assert.equal(s.run('dnf list installed nosuchpkg').code, 1);
    assert.match(s.run('dnf list installed nosuchpkg').stderr, /Error: No matching Packages to list/);
    assert.match(s.run('dnf info httpd').stdout, /^Name\s+: httpd$/m);
    assert.match(s.run('dnf search nginx').stdout, /=+ Name Exactly Matched: nginx =+/);
    assert.match(s.run('dnf search zzzz').stdout, /^No matches found\.$/m);
    assert.equal(s.run('dnf search zzzz').code, 0);
    assert.match(s.run('dnf frob').stderr, /No such command: frob/);
    assert.match(s.run('sudo dnf install -y cowsay').stdout, /cowsay\s+noarch\s+3\.8\.4-3\.el10_2\s+epel/);
    assert.equal(s.run('sudo dnf remove -y nginx').code, 0);
    assert.equal(s.sys.services.has('nginx'), false);
  } finally { setDistro('fedora'); }
  // the open edition keeps Fedora's dnf5
  const f = Shell.fromSpec({}, '/home/op', { installed: ['httpd'] });
  assert.ok(!isRhel());
  assert.doesNotMatch(f.run('sudo dnf install -y nginx').stdout, /Dependencies resolved\./);
});

test('systemctl without sudo explains polkit, not just "run as root"', () => {
  const s = Shell.fromSpec({}, '/home/op', { installed: ['httpd'] });
  const r = s.run('systemctl start httpd');
  assert.notEqual(r.code, 0);
  assert.match(r.stderr, /Interactive authentication required/);
  assert.match(r.stderr, /polkit may ask for an admin password/);
});

test('the README "What you\'ll learn" lists every world\'s objectives as the game states them', async () => {
  const { readFileSync } = await import('node:fs');
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const section = readme.slice(readme.indexOf("## What you'll learn"), readme.indexOf('## How to play'));
  for (const w of WORLDS) for (const line of w.learn) assert.ok(section.includes(`- ${line}\n`), `README has World ${w.n}: "${line}"`);
});

test('every level asks for more than "Type:" prompts, so copying the screen cannot clear it', () => {
  for (const w of WORLDS) for (const l of w.levels) assert.ok(challenges(l).some((c) => c.tier >= 2), `${l.id}: has a goal with no command shown`);
});

test('Red Hat edition: every World 5 answer still wins on RHEL (DNF 4)', () => {
  setDistro('rhel');
  try {
    const w5 = WORLDS.find((w) => w.n === 5)!;
    for (const level of w5.levels) playable(level, `rhel ${level.id}`);
  } finally { setDistro('fedora'); }
});

test('field guide: every form a goal asks for has a line, in every variant, and each card holds 4-5 forms with the right one', async () => {
  const { GUIDE, guideFor } = await import('../src/game/guide.ts');
  for (const world of WORLDS) for (const level of world.levels) for (let k = 0; k < variantCount(level); k++) {
    const lv = variantLevel(level, k);
    for (const c of challenges(lv)) {
      if (c.tier < 2) continue;
      assert.ok(GUIDE[c.pattern], `${c.id} v${k}: the guide explains "${c.pattern}"`);
      const lines = guideFor(c, lv, world, rng(k + 1));
      assert.ok(lines.length >= 4 && lines.length <= 5, `${c.id}: ${lines.length} forms on the card`);
      assert.equal(lines.filter(([p]) => p === c.pattern).length, 1, `${c.id}: its own form once`);
      assert.equal(new Set(lines.map(([p]) => p)).size, lines.length, `${c.id}: no form twice`);
      assert.ok(lines.every(([, what]) => what.length > 10), `${c.id}: every form has a meaning`);
    }
  }
  for (const [form, what] of Object.entries(GUIDE)) assert.ok(form.trim() && what.trim() && !/\.$/.test(what), `guide line for ${form}`);
});

test('field guide: look-alikes make you choose (go up one folder sits beside cd ~, cd - and cd <folder>)', async () => {
  const { guideFor, EXTRA, GUIDE } = await import('../src/game/guide.ts');
  const up = challenges(WORLD1.levels[0]).find((x) => x.id === 'cd-up')!;
  const forms = guideFor(up, WORLD1.levels[0], WORLD1, rng(1)).map(([p]) => p);
  for (const f of ['cd ..', 'cd ~', 'cd -', 'cd <folder>']) assert.ok(forms.includes(f), `the card has ${f}: ${forms.join(' · ')}`);
  for (const f of Object.keys(EXTRA)) assert.ok(!GUIDE[f], `${f} is a look-alike, not a form a goal asks for`);
  // a World 1 card never shows forms from later worlds
  const later = ['grep', 'sort', 'uniq', 'wc', 'tail', 'cut', 'chmod', 'chown', 'find', 'systemctl', 'dnf', 'rpm'];
  for (const c of challenges(WORLD1.levels[1]).filter((x) => x.tier >= 2)) for (const [p] of guideFor(c, WORLD1.levels[1], WORLD1, rng(2))) assert.ok(!later.includes(p.split(' ')[0]), `${c.id}: ${p}`);
});

test('field guide: the right form is not always in the same place', async () => {
  const { guideFor } = await import('../src/game/guide.ts');
  const c = challenges(WORLD1.levels[1]).find((x) => x.id === 'mkdir-backup')!;
  const places = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => guideFor(c, WORLD1.levels[1], WORLD1, rng(s)).findIndex(([p]) => p === c.pattern)));
  assert.ok(places.size >= 3, `positions seen: ${[...places]}`);
});
