// Attract mode: ?demo=1 plays real fights by itself (typed answers the real shell accepts), shows a
// label, saves nothing and makes no sound; a key or a click ends it and only goes back to the title;
// the idle demo starts after 20 s on the title, never with prefers-reduced-motion.
// Usage: node tests/demo-test.cjs [file.html]
const { GAME, launch, check, done } = require('./lib.cjs');
const FILE = process.argv[2] || GAME;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dump = (page) => page.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]))));

async function openPage(browser, { query = '', reduced = false, seed = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, offline: true, colorScheme: 'dark', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (seed) await page.addInitScript(() => { try { if (!sessionStorage.getItem('ez-seeded')) { localStorage.setItem('command-quest.mode', 'easy'); localStorage.setItem('command-quest.settings', JSON.stringify({ mode: 'easy', lowGraphics: true, theme: 'dark', music: 0.6, sound: 0.8 })); sessionStorage.setItem('ez-seeded', '1'); } } catch {} });
  await page.goto(`file://${FILE}${query}#fast=1&q=low`);
  await page.waitForFunction(() => window.__ez && window.__ez.frames >= 2, null, { timeout: 90000 });
  return { page, ctx, errors };
}

(async () => {
  const browser = await launch();
  try {
    // ?demo=1: a real fight, the label, nothing saved, no sound
    {
      const { page, ctx, errors } = await openPage(browser, { query: '?demo=1' });
      const before = await dump(page);
      await page.waitForFunction(() => __ez.demo.on && __ez.screen === 'game', null, { timeout: 10000 });
      check(true, '?demo=1 starts the demo within a few seconds');
      const tag = await page.evaluate(() => { const e = document.querySelector('.demo-tag'); return { shown: !!e && !e.hidden && e.getBoundingClientRect().width > 0, text: e?.textContent }; });
      check(tag.shown && tag.text === 'DEMO · press any key', `the DEMO label shows ${JSON.stringify(tag)}`);
      check(await page.evaluate(() => __ez.mode === 'expert'), 'the demo plays on Expert timers (no typing ghost)');
      await page.waitForFunction(() => __ez.phase === 'combat' && document.querySelector('#ez-input').value.length > 0, null, { timeout: 90000, polling: 30 });
      check(true, 'the demo types into the terminal during a fight');
      const goal = await page.evaluate(() => __ez.challenge());
      await page.waitForFunction(() => __ez.phase === 'kill', null, { timeout: 60000, polling: 50 });
      const typed = await page.evaluate(() => [...document.querySelectorAll('.combat .out .cmd')].map((e) => e.textContent).pop());
      check(goal && typed === `$ ${goal.answers[0]}`, `it beats the enemy with a right answer: ${typed} for "${goal && goal.prompt}"`);
      check(await dump(page) === before, 'beating an enemy in the demo saved nothing (progress and What you’ve learned are untouched)');
      check(await page.evaluate(() => __ez.audio === false), 'the demo made no sound (the audio never started)');
      await page.keyboard.press('Enter');
      check(await page.evaluate(() => !__ez.demo.on && __ez.screen === 'title'), 'a key press ends the demo and shows the title');
      await sleep(600);
      check(await page.evaluate(() => __ez.screen === 'title' && __ez.mode === 'easy'), 'the key only goes back to the title (it doesn’t also press Play), and the player’s mode is back');
      check(await page.evaluate(() => document.querySelector('.demo-tag').hidden), 'the label is gone');
      await sleep(2600);
      check(await page.evaluate(() => !__ez.demo.on), 'after a key press the loop stops, so a player can play');
      check(await dump(page) === before, 'storage is still unchanged');
      check(await page.evaluate(() => __ez.audio === false), 'the key that ended the demo didn’t start the music either');
      check(errors.length === 0, `demo=1: no page errors ${errors.join(' | ')}`);
      await ctx.close();
    }
    // &label=0, a click ends it, and the click doesn't land on the title
    {
      const { page, ctx, errors } = await openPage(browser, { query: '?demo=1&label=0' });
      await page.waitForFunction(() => __ez.demo.on, null, { timeout: 10000 });
      check(await page.evaluate(() => document.querySelector('.demo-tag').hidden), '&label=0 hides the label for clean captures');
      await page.waitForFunction(() => document.querySelector('#ez-play') === null, null, { timeout: 10000 });
      // click where the title's Play button will be once the title comes back
      await page.mouse.click(640, 420);
      check(await page.evaluate(() => !__ez.demo.on && __ez.screen === 'title'), 'a click ends the demo and shows the title');
      await sleep(600);
      check(await page.evaluate(() => __ez.screen === 'title'), 'the click only goes back to the title');
      check(errors.length === 0, `click: no page errors ${errors.join(' | ')}`);
      await ctx.close();
    }
    // the idle demo
    {
      const { page, ctx, errors } = await openPage(browser);
      check(await page.evaluate(() => !__ez.demo.on), 'no demo straight away without ?demo=1');
      await page.evaluate(() => __ez.demoIdle(19000)); await sleep(500);
      check(await page.evaluate(() => !__ez.demo.on), 'no demo before 20 s idle');
      await page.evaluate(() => __ez.demoIdle(21000));
      await page.waitForFunction(() => __ez.demo.on, null, { timeout: 10000 });
      check(true, 'after 20 s idle on the title the demo starts by itself');
      const before = await page.evaluate(() => localStorage.getItem('command-quest.progress'));
      await page.keyboard.press('a');
      check(await page.evaluate(() => !__ez.demo.on && __ez.screen === 'title'), 'any key ends the idle demo');
      check(await page.evaluate(() => localStorage.getItem('command-quest.progress')) === before, 'the idle demo saved no progress');
      check(errors.length === 0, `idle: no page errors ${errors.join(' | ')}`);
      await ctx.close();
    }
    {
      const { page, ctx } = await openPage(browser, { reduced: true });
      await page.evaluate(() => __ez.demoIdle(60000)); await sleep(1000);
      check(await page.evaluate(() => !__ez.demo.on), 'with prefers-reduced-motion the idle demo doesn’t start by itself');
      await ctx.close();
    }
    {
      const { page, ctx } = await openPage(browser, { query: '?demo=1', reduced: true });
      await page.waitForFunction(() => __ez.demo.on, null, { timeout: 10000 });
      check(true, 'with prefers-reduced-motion, ?demo=1 still plays the demo');
      await ctx.close();
    }
  } finally { await browser.close(); done(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });
