// The learning standard in the browser (argv: optional path to the HTML, default the Red Hat edition):
// 1. a bot that only follows what the screen says (the Type: text, the Easy ghost, the pattern shown
//    after a miss, otherwise the goal's own words) does not clear a level: what it missed comes back with
//    no second try and no help, and the run ends in a death;
// 2. the end screen after that loss teaches: "You can now…", every miss with the right answer and why,
//    where to go deeper and what to play next;
// 3. a player who misses once and then learns it meets the miss again as a comeback, and clears it;
// 4. the title and the first intro say what World 1 teaches, matching the README;
// 5. what you beat is kept in "What you've learned".
const fs = require('fs');
const path = require('path');
const { launch, open, phase, shot, check, done, ROOT } = require('./lib.cjs');
const FILE = process.argv[2] ? path.resolve(process.argv[2]) : undefined;

async function typeAndRun(page, text) {
  await page.evaluate(() => { const i = document.getElementById('ez-input'); i && i.focus(); });
  await page.keyboard.type(text, { delay: 4 });
  await page.keyboard.press('Enter');
}

(async () => {
  const browser = await launch();
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');

  for (const level of ['Front Door', 'Folder Row']) {
    // ---------------------------------------------------------------- 1. the prompts-only bot
    const { page, errors, ctx } = await open(browser, { mode: 'easy', theme: 'dark', low: true, extra: 'seed=7', ...(FILE ? { file: FILE } : {}) });
    if (level === 'Front Door') {
      const learn = await page.locator('#ez-learn li').allTextContents();
      check(learn.length >= 2 && learn.length <= 3, `the title says what World 1 teaches (${learn.length} lines)`);
      check(learn.every((t) => readme.includes(t)), 'the README "What you\'ll learn" has the same lines as the title');
      await page.keyboard.press('Enter');
      await phase(page, 'intro');
      const intro = await page.locator('#ez-intro-learn li').allTextContents();
      check(intro.join('|') === learn.join('|'), 'the first intro card repeats them');
    } else {
      // unlock the level the way a player would have: the progress store says World 1 level 2 is open
      await page.evaluate(() => localStorage.setItem('command-quest.progress', JSON.stringify({ worlds: { w1: { unlocked: { easy: 3, expert: 0 }, done: { easy: false, expert: false } } }, best: {} })));
      await page.reload(); await page.waitForFunction(() => window.__ez && window.__ez.frames > 2);
      await page.locator('.levels .btn', { hasText: level }).click();
      await phase(page, 'intro');
    }
    await page.keyboard.press('Enter');
    let misses = 0, comebacks = 0, guides = 0, typed = [], end = null, endTag = null;
    for (let guard = 0; guard < 80; guard++) {
      const ph = await phase(page, ['combat', 'guide', 'missed', 'dead', 'done', 'walk', 'spawn', 'kill', 'between'], 60000);
      if (ph === 'guide') { guides++; await page.keyboard.press('Enter'); await phase(page, 'combat'); continue; }
      if (ph === 'dead' || ph === 'done') { end = ph; break; }
      if (ph === 'missed') { misses++; await page.keyboard.press('Enter'); await phase(page, 'combat'); continue; }
      if (ph !== 'combat') { await page.waitForFunction(() => ['combat', 'guide', 'missed', 'dead', 'done'].includes(window.__ez.phase), null, { timeout: 30000 }); continue; }
      const st = await page.evaluate(() => ({ c: window.__ez.challenge(), ghost: window.__ez.ghost, help: window.__ez.help, tag: window.__ez.tag }));
      if (!st.c) continue;
      if (st.tag === 'comeback') comebacks++;
      endTag = st.tag;
      // only what is on the screen right now
      const m = /^Type:\s*(.*)$/.exec(st.c.prompt);
      const text = m ? m[1] : st.ghost ? st.ghost : st.help && st.help.includes(st.c.pattern) ? st.c.pattern : st.c.prompt.replace(/^bash:\s*/, '');
      typed.push(text);
      await typeAndRun(page, text);
      await page.waitForFunction(() => window.__ez.phase !== 'combat' || window.__ez.timeLeft > 0, null, { timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(250);
    }
    console.log(`     ${level}: bot typed ${typed.length} commands (${typed.slice(0, 8).join(' · ')} …), ${misses} misses, ${comebacks} comebacks, ended ${end}`);
    check(end === 'dead', `${level}: following on-screen prompts alone does not clear the level, even with ${guides} field guide(s) shown first`);
    check(misses >= 1, `${level}: the bot got a miss card first, not an instant death`);
    if (level === 'Front Door') check(comebacks >= 1 && endTag === 'comeback', `${level}: the miss came back at the end of the level with no help, and that ended the run`);

    // ---------------------------------------------------------------- 2. the end screen after a loss
    let layer = await page.evaluate(() => window.__ez.layer);
    check(/Right answers:/.test(layer) && /Why:/.test(layer), `${level}: the death card shows the right answers and why`);
    await page.getByRole('button', { name: /End run/ }).click();
    await phase(page, 'review');
    layer = await page.evaluate(() => window.__ez.layer);
    console.log(`     run review: ${layer.slice(0, 400)}`);
    check(await page.locator('#ez-cannow li').count() >= 1 && await page.locator('#ez-cannow li').count() <= 3, `${level}: after the loss, 1-3 "You can now…" lines`);
    const missItems = await page.locator('#ez-misses li').count();
    check(missItems >= 1 && missItems === (layer.match(/Right: /g) || []).length && missItems === (layer.match(/Why: /g) || []).length, `${level}: every miss is listed with the right answer and why (${missItems})`);
    check(/man |help cd/.test(layer) && /Practice room/.test(layer) && /Next here: World 2/.test(layer), `${level}: the next step (man page, Practice room, next world and game)`);
    await shot(page, `learning-review-${level.replace(/\W+/g, '-').toLowerCase()}`);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__ez.screen === 'title');
    check(errors.length === 0, `${level}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  // ---------------------------------------------------------------- 3. comeback, cleared
  {
    const { page, errors, ctx } = await open(browser, { mode: 'easy', theme: 'light', low: true, extra: 'seed=11', ...(FILE ? { file: FILE } : {}) });
    await page.keyboard.press('Enter'); await phase(page, 'intro'); await page.keyboard.press('Enter');
    let missedId = null, cameBack = null, kills = 0, guides = 0;
    for (let guard = 0; guard < 80; guard++) {
      const ph = await phase(page, ['combat', 'guide', 'missed', 'dead', 'done', 'walk', 'spawn', 'kill', 'between'], 60000);
      if (ph === 'guide') { guides++; await page.keyboard.press('Enter'); await phase(page, 'combat'); continue; }
      if (ph === 'dead' || ph === 'done') break;
      if (ph === 'missed') { await page.keyboard.press('Enter'); await phase(page, 'combat'); continue; }
      if (ph === 'kill') { kills++; await page.waitForFunction(() => window.__ez.phase !== 'kill', null, { timeout: 20000 }); continue; }
      if (ph !== 'combat') { await page.waitForFunction(() => ['combat', 'guide', 'missed', 'dead', 'done'].includes(window.__ez.phase), null, { timeout: 30000 }); continue; }
      const st = await page.evaluate(() => ({ c: window.__ez.challenge(), tag: window.__ez.tag, layer: window.__ez.layer }));
      if (!st.c) continue;
      if (st.tag === 'comeback') cameBack = st.c.id;
      // miss the first goal that is not a Type: prompt once, then answer everything right
      if (!missedId && !/^Type:/.test(st.c.prompt)) { missedId = st.c.id; await typeAndRun(page, 'echo nope'); }
      else await typeAndRun(page, st.c.answers[0]);
      await page.waitForTimeout(150);
    }
    const ph = await page.evaluate(() => window.__ez.phase);
    check(!!missedId && cameBack === missedId, `the missed goal (${missedId}) came back at the end of the level (${cameBack})`);
    check(ph === 'done', `answering the comeback right clears the level (${ph})`);
    // ---------------------------------------------------------------- 5. the learned log
    await page.getByRole('button', { name: /End run/ }).click();
    await phase(page, 'review'); await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.__ez.screen === 'title');
    const btn = page.locator('#ez-learned');
    check(await btn.count() === 1 && /\d/.test(await btn.textContent()), `the title offers What you've learned ("${(await btn.textContent()).trim()}")`);
    await btn.click();
    const log = await page.locator('#ez-learnedlog').textContent();
    check(/pwd/.test(log) && /Shell Street/.test(log), 'the learned log keeps what was beaten, by world');
    await shot(page, 'learning-learned-log');
    check(errors.length === 0, `comeback: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  // ---------------------------------------------------------------- 6. the field guide on a phone, light and dark
  for (const theme of ['light', 'dark']) {
    const { page, errors, ctx } = await open(browser, { width: 390, height: 844, mode: 'easy', theme, low: true, extra: 'seed=3', ...(FILE ? { file: FILE } : {}) });
    await page.keyboard.press('Enter'); await phase(page, 'intro'); await page.keyboard.press('Enter');
    for (let guard = 0; guard < 20; guard++) {
      const ph = await phase(page, ['combat', 'guide', 'walk', 'spawn', 'kill'], 60000);
      if (ph === 'guide') break;
      if (ph !== 'combat') { await page.waitForFunction(() => ['combat', 'guide'].includes(window.__ez.phase), null, { timeout: 30000 }); continue; }
      const c = await page.evaluate(() => window.__ez.challenge());
      await typeAndRun(page, c.answers[0]);
      await page.waitForTimeout(200);
    }
    check(await page.evaluate(() => window.__ez.phase) === 'guide', `390x844 ${theme}: the first goal with no command shown opens the field guide`);
    const m = await page.evaluate(() => {
      const card = document.getElementById('ez-guide'), sc = card.parentElement;
      const small = [...card.querySelectorAll('dt, dd, p')].map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((f) => f < 12);
      const wide = [...card.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 0.5).length;
      return { overflow: sc.scrollWidth > sc.clientWidth + 1, small: small.length, wide };
    });
    check(!m.overflow && m.wide === 0 && m.small === 0, `390x844 ${theme}: the guide fits the phone, nothing off the side, no text under 12 px (${JSON.stringify(m)})`);
    await shot(page, `learning-guide-390-${theme}`);
    await page.locator('#ez-guide-go').click();
    await phase(page, 'combat');
    check(await page.locator('#ez-guide').count() === 0, `390x844 ${theme}: tapping Got it hides the guide`);
    check(errors.length === 0, `guide ${theme}: no page errors ${errors.slice(0, 3).join(' | ')}`);
    await ctx.close();
  }

  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
