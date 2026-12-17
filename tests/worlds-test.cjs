// Plays Worlds 2-5 (or the worlds given) from start to finish in the browser, typing an accepted
// answer for every enemy with real key presses, and checks every enemy falls, every level and the
// boss are played and the world-clear card shows. A screenshot of each enemy goes to shots/.
// Usage: node tests/worlds-test.cjs [--worlds 2,3] [--mode easy|expert] [--file other.html] [--theme light|dark]
// EZ_WORLDS=2,3 does the same as --worlds, also through run-all (CI splits the worlds groups this way).
const path = require('path');
const { launch, open, phase, shot, check, done } = require('./lib.cjs');

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const WORLDS = arg('worlds', process.env.EZ_WORLDS || '2,3,4,5').split(',').map(Number);
const MODE = arg('mode', 'easy');
const FILE = arg('file', undefined);
const THEME = arg('theme', 'light');

(async () => {
  const browser = await launch();
  for (const n of WORLDS) {
    const t0 = Date.now();
    const { page, errors, ctx } = await open(browser, { mode: MODE, theme: THEME, low: true, extra: `world=${n}`, ...(FILE ? { file: path.resolve(FILE) } : {}) });
    check(await page.evaluate(() => window.__ez.world) === n && await page.evaluate(() => window.__ez.island) === `w${n}`, `World ${n}: picked on the title, island w${n} showing`);
    await shot(page, `w${n}-title`).catch(() => {});
    await page.keyboard.press('Enter');
    let kills = 0, commands = 0, reviews = 0, guides = 0;
    const levels = new Set();
    for (let guard = 0; guard < 300; guard++) {
      const ph = await phase(page, ['intro', 'combat', 'guide', 'done', 'world', 'dead'], 90000);
      if (ph === 'guide') { guides++; await page.keyboard.press('Enter'); await phase(page, 'combat'); continue; }
      if (ph === 'world' || ph === 'dead') { if (ph === 'dead') check(false, `World ${n}: died: ${(await page.evaluate(() => window.__ez.layer)).slice(0, 300)}`); break; }
      if (ph === 'intro') { levels.add(await page.evaluate(() => window.__ez.level)); await page.keyboard.press('Enter'); await phase(page, ['walk', 'spawn', 'combat']); continue; }
      if (ph === 'done') { await page.keyboard.press('Enter'); continue; }
      const st = await page.evaluate(() => ({ c: window.__ez.challenge(), level: window.__ez.level, enemy: window.__ez.enemy, round: window.__ez.round, step: window.__ez.step, tag: window.__ez.tag }));
      if (st.tag === 'review') reviews++;
      if (st.round === 0 && st.step === 0) {
        await page.waitForFunction(() => window.__ez.settled, null, { timeout: 15000 }).catch(() => {});
        await shot(page, `w${n}-l${st.level + 1}-e${st.enemy + 1}`).catch(() => {});
      }
      const form = st.c.answers[(st.level + st.enemy + commands) % st.c.answers.length];
      await page.keyboard.type(form, { delay: 4 });
      await page.keyboard.press('Enter');
      commands++;
      const after = await phase(page, ['combat', 'guide', 'between', 'kill', 'dead', 'missed'], 20000);
      if (after === 'dead' || after === 'missed') { check(false, `World ${n}: "${form}" should have won (${st.c.id}): ${(await page.evaluate(() => window.__ez.layer)).slice(0, 200)}`); break; }
      if (after === 'kill') { kills++; await page.waitForFunction(() => window.__ez.phase !== 'kill', null, { timeout: 20000 }); }
      if (after === 'between' || after === 'combat') await page.waitForFunction(() => ['combat', 'guide', 'kill', 'done', 'world'].includes(window.__ez.phase), null, { timeout: 20000 }).catch(() => {});
    }
    const layer = await page.evaluate(() => window.__ez.layer);
    check(await page.evaluate(() => window.__ez.phase) === 'world', `World ${n} finished in ${MODE}: ${kills} enemies, ${commands} commands, ${Math.round((Date.now() - t0) / 1000)} s`);
    check([0, 1, 2, 3].every((l) => levels.has(l)), `World ${n}: all three levels and the boss were played`);
    check(await page.locator('#ez-title').count() === 1 && layer.length > 40, `World ${n}: world-clear card shown ("${layer.slice(0, 80)}…")`);
    if (n < 5) check(await page.locator('#ez-nextworld').count() === 1, `World ${n}: card offers World ${n + 1}`);
    check(MODE === 'easy' ? guides >= 5 : guides === 0, `World ${n}: ${guides} field guides (${MODE})`);
    check(reviews === 2, `World ${n}: level 2 mixed in 2 review rounds from earlier worlds (${reviews})`);
    check(await page.locator('#ez-cheat dt').count() >= 5 && await page.locator('#ez-cannow li').count() >= 2 && /Go deeper/.test(layer), `World ${n}: the clear card has a cheat sheet, "You can now…" and where to go deeper`);
    if (n === 5) check(/man (systemctl|dnf|rpm)/.test(layer) && (await page.evaluate(() => window.__ez.edition) === 'redhat' ? layer.includes('docs.redhat.com, Red Hat Enterprise Linux 10') : layer.includes('the dnf5 manual at dnf5.readthedocs.io')), 'World 5: the clear card points to the right dnf docs for the edition');
    await shot(page, `w${n}-clear`).catch(() => {});
    if (n === 5) {
      // the Expert final: ten goals from all five worlds, two each
      check(await page.locator('#ez-final').count() === 1, 'World 5 clear offers the Expert final');
      await page.locator('#ez-final').click();
      await phase(page, 'intro');
      check(await page.evaluate(() => window.__ez.final) && await page.evaluate(() => window.__ez.plan) === 10, 'the final has ten goals');
      check(await page.locator('#ez-intro-learn li').count() === 2, 'the final says what it checks');
      await page.keyboard.press('Enter');
      for (let guard = 0; guard < 60; guard++) {
        const ph = await phase(page, ['walk', 'spawn', 'combat', 'world', 'dead', 'missed'], 90000);
        if (ph === 'world' || ph === 'dead' || ph === 'missed') { if (ph !== 'world') check(false, `final: ${ph}: ${(await page.evaluate(() => window.__ez.layer)).slice(0, 200)}`); break; }
        if (ph !== 'combat') { await page.waitForFunction(() => ['combat', 'world'].includes(window.__ez.phase), null, { timeout: 30000 }); continue; }
        const c = await page.evaluate(() => window.__ez.challenge());
        check(await page.evaluate(() => window.__ez.ghost) === '', `final ${c.id}: no syntax ghost`);
        await page.keyboard.type(c.answers[0], { delay: 4 }); await page.keyboard.press('Enter');
        await phase(page, ['kill', 'combat', 'world', 'missed', 'dead'], 20000);
        await page.waitForFunction(() => window.__ez.phase !== 'kill', null, { timeout: 20000 });
      }
      check(await page.locator('#ez-finalcard').count() === 1 && /10 of 10/.test(await page.evaluate(() => window.__ez.layer)), 'the final ends on its card: 10 of 10 on the first try');
      await shot(page, 'final-clear').catch(() => {});
    }
    check(errors.length === 0, `World ${n}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
