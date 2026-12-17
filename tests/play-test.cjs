// Walk-through of World 1 in one mode (argv: easy | expert): every level and the boss, typed with
// real key presses, using a different accepted form for each enemy. Then deaths and restarts,
// timeouts, each power-up, pause, the Practice room and settings.
const { launch, open, phase, shot, check, done } = require('./lib.cjs');
const MODE = process.argv[2] === 'expert' ? 'expert' : 'easy';

async function typeAndRun(page, text) {
  await page.keyboard.type(text, { delay: 8 });
  await page.keyboard.press('Enter');
}

(async () => {
  const browser = await launch();
  // Low graphics keeps software WebGL fast enough; the sizes test covers full graphics.
  const { page, errors } = await open(browser, { mode: MODE, theme: MODE === 'easy' ? 'light' : 'dark', low: true });
  check(await page.evaluate(() => window.__ez.mode) === MODE, `mode is ${MODE} (stored in localStorage)`);
  check(await page.evaluate(() => window.__ez.screen) === 'title', 'opens on the title screen');

  // ---------------------------------------------------------------- the whole world
  await page.keyboard.press('Enter');
  let kills = 0, commands = 0, guides = 0, formsUsed = new Set();
  const seenLevels = new Set();
  const t0 = Date.now();
  for (let guard = 0; guard < 200; guard++) {
    const ph = await phase(page, ['intro', 'combat', 'guide', 'done', 'world'], 90000);
    if (ph === 'world') break;
    if (ph === 'guide') {
      guides++;
      if (guides === 1) {
        const g = await page.evaluate(() => ({ layer: window.__ez.layer, t: window.__ez.timeLeft, total: window.__ez.timeTotal }));
        const forms = await page.locator('#ez-guide dt').count();
        console.log(`     field guide: ${g.layer.slice(0, 240)}`);
        check(MODE === 'easy', 'the field guide shows in Easy');
        check(forms >= 4 && forms <= 5 && /the clock waits/i.test(g.layer), `the field guide shows ${forms} forms, each with what it does, and the clock waits`);
        await page.waitForTimeout(1500);
        check(await page.evaluate(() => window.__ez.timeLeft) === g.t && g.t === g.total, 'the clock does not run while the guide is up');
        await shot(page, `play-${MODE}-guide`);
      }
      await page.keyboard.press('Enter');
      await phase(page, 'combat');
      check(await page.locator('#ez-guide').count() === 0 || guides > 1, 'Enter hides the guide before you type');
      continue;
    }
    if (ph === 'intro') { seenLevels.add(await page.evaluate(() => window.__ez.level)); await page.keyboard.press('Enter'); await phase(page, ['walk', 'spawn', 'combat']); continue; }
    if (ph === 'done') { await page.keyboard.press('Enter'); continue; }
    // combat
    const st = await page.evaluate(() => ({ c: window.__ez.challenge(), level: window.__ez.level, enemy: window.__ez.enemy, total: window.__ez.timeTotal, ghost: window.__ez.ghost }));
    if (commands === 0) {
      check(st.c.prompt === 'Type: pwd', 'first enemy: "Type: pwd"');
      check(MODE === 'easy' ? Math.abs(st.total - 14) < 0.01 : Math.abs(st.total - 8) < 0.01, `first timer ${st.total} s (${MODE === 'easy' ? 'Easy 8 × 1.75' : 'Expert 8'})`);
      check(MODE === 'easy' ? st.ghost === 'pwd' : st.ghost === '', `syntax ghost ${MODE === 'easy' ? 'shows' : 'is hidden'} ("${st.ghost}")`);
      await shot(page, `play-${MODE}-first-combat`);
    }
    const form = st.c.answers[(st.level + st.enemy + commands) % st.c.answers.length];
    formsUsed.add(form);
    await page.evaluate(() => { const i = document.getElementById('ez-input'); i && i.focus(); });
    await typeAndRun(page, form);
    commands++;
    const after = await phase(page, ['combat', 'guide', 'between', 'kill', 'dead', 'missed'], 20000);
    if (after === 'dead' || after === 'missed') { check(false, `"${form}" should have won (${st.c.id}): ${await page.evaluate(() => window.__ez.layer)}`); break; }
    if (after === 'kill') {
      kills++;
      const toast = await page.evaluate(() => window.__ez.toast);
      if (kills === 1) check(/Exit 0\./.test(toast) && /working directory/.test(toast), `after a kill, one line explains the command ("${toast.slice(0, 70)}…")`);
      await page.waitForFunction(() => window.__ez.phase !== 'kill', null, { timeout: 20000 });
    }
    if (after === 'between' || (after === 'combat' && commands > 0)) await page.waitForFunction(() => ['combat', 'guide', 'kill'].includes(window.__ez.phase), null, { timeout: 20000 }).catch(() => {});
  }
  const world = await page.evaluate(() => window.__ez.phase);
  check(world === 'world', `World 1 finished in ${MODE} (${kills} enemies, ${commands} commands, ${formsUsed.size} different answer forms, ${Math.round((Date.now() - t0) / 1000)} s)`);
  check(kills === 19, `all 19 enemies defeated (got ${kills})`);
  check(MODE === 'easy' ? guides >= 8 : guides === 0, `field guides: ${guides} (${MODE === 'easy' ? 'Easy, on each new form' : 'none in Expert'})`);
  check([0, 1, 2, 3].every((l) => seenLevels.has(l)), 'all three levels and the boss were played');
  check(/Shell Street is tidy/.test(await page.evaluate(() => window.__ez.layer)), 'world-clear card shown');
  check(/World 2 is open: Pipe Works/.test(await page.evaluate(() => window.__ez.layer)) && await page.locator('#ez-nextworld').count() === 1, 'world-clear card opens World 2 and offers to go on');
  await shot(page, `play-${MODE}-world-clear`);
  await page.locator('#ez-title').click();
  await page.waitForFunction(() => window.__ez.screen === 'title');
  check(await page.locator('#ez-world-2').isEnabled(), 'World 2 is open on the title afterwards');
  const locked = await page.locator('.levels .btn[disabled]').count();
  check(locked === 0, 'every level unlocked on the title afterwards');

  // ---------------------------------------------------------------- miss card, death and restart
  await page.locator('.levels .btn', { hasText: 'Folder Row' }).click();
  await phase(page, 'intro'); await page.keyboard.press('Enter');
  await phase(page, 'combat');
  await typeAndRun(page, 'ls -a'); // Dot Ghost
  await phase(page, ['kill', 'combat']); await phase(page, 'combat', 30000);
  check(await page.evaluate(() => window.__ez.enemy) === 1, 'Folder Row: on the second enemy');
  await typeAndRun(page, 'mkdir backup extra');
  await phase(page, 'missed');
  let layer = await page.evaluate(() => window.__ez.layer);
  console.log(`     miss card: ${layer.slice(0, 300)}`);
  check(/What happened:/.test(layer) && /unexpected \/home\/op\/extra/.test(layer), 'first miss: a card says what happened ("unexpected /home/op/extra")');
  check(layer.includes('Pattern: mkdir <name>') && layer.includes('man: mkdir - make directories'), 'the miss card shows the pattern and the man page line');
  check(!/Right answers/.test(layer), 'the first miss does not give the answer away');
  const held = await page.evaluate(() => window.__ez.timeLeft);
  await page.waitForTimeout(5200);
  check(await page.evaluate(() => window.__ez.phase) === 'missed' && await page.evaluate(() => window.__ez.timeLeft) === held, 'the miss card stays up (5 s and more) with the clock stopped until you move on');
  await shot(page, `play-${MODE}-miss`);
  await page.keyboard.press('Enter');
  await phase(page, 'combat');
  check(await page.evaluate(() => [window.__ez.enemy, window.__ez.challenge().id, window.__ez.timeLeft === window.__ez.timeTotal]).then((a) => a[0] === 1 && a[1] === 'mkdir-backup' && a[2]), 'Try again: the same enemy, with a full clock');
  await typeAndRun(page, 'mkdir backup extra');
  await phase(page, 'dead');
  layer = await page.evaluate(() => window.__ez.layer);
  console.log(`     death card: ${layer.slice(0, 300)}`);
  check(/Right answers:/.test(layer) && layer.includes('mkdir backup') && layer.includes('mkdir ./backup'), 'second miss: death shows the right answers');
  check(/Why: mkdir makes a new, empty directory/.test(layer), 'death says why the answer works');
  check(layer.includes('man: mkdir - make directories'), 'death shows the man page line');
  await shot(page, `play-${MODE}-death`);
  // regression (a race seen under load): a late "focus the terminal" timer must not take focus off
  // Retry, and Enter must still retry even if focus is left in the terminal
  await page.waitForTimeout(400);
  check(await page.evaluate(() => document.activeElement && document.activeElement.id) === 'ez-retry', 'death card keeps focus on Retry');
  await page.focus('#ez-input');
  await page.keyboard.press('Enter');
  await phase(page, 'intro', 15000);
  check(await page.evaluate(() => [window.__ez.level, window.__ez.enemy, window.__ez.cwd, window.__ez.attempt]).then((a) => a[0] === 1 && a[1] === 0 && a[2] === '/home/op' && a[3] === 1), 'restart is at the start of the same level (attempt 1, not the start of the game), files reset');
  check(/other names/.test(await page.evaluate(() => window.__ez.layer)), 'the restart says the names and order changed');

  // ---------------------------------------------------------------- timeout
  await page.keyboard.press('Enter'); await phase(page, 'combat');
  await page.evaluate(() => window.__ez.setTimeLeft(0.05));
  await phase(page, 'missed', 5000);
  check(/Time ran out/.test(await page.evaluate(() => window.__ez.layer)), 'a timeout is a miss ("Time ran out")');
  await page.keyboard.press('Enter'); await phase(page, 'combat');
  await page.evaluate(() => window.__ez.setTimeLeft(0.05));
  await phase(page, 'dead', 5000);
  check(true, 'a second timeout on the same enemy is a death');

  // ---------------------------------------------------------------- power-ups
  await page.keyboard.press('Enter'); await phase(page, 'intro'); await page.keyboard.press('Enter'); await phase(page, 'combat');
  await page.evaluate(() => { window.__ez.give('coffee'); window.__ez.give('man'); window.__ez.give('tab'); window.__ez.give('sudo'); });
  const before = await page.evaluate(() => window.__ez.timeLeft);
  await page.keyboard.press('Alt+c');
  const afterCoffee = await page.evaluate(() => window.__ez.timeLeft);
  check(afterCoffee - before > 2.5 && afterCoffee - before < 3.2, `coffee adds 3 s (${before.toFixed(2)} → ${afterCoffee.toFixed(2)})`);
  await page.keyboard.press('Alt+m');
  const help = await page.evaluate(() => window.__ez.help);
  const pat = await page.evaluate(() => window.__ez.challenge().pattern);
  check(help.includes(pat) && / - /.test(help), `man page shows the syntax pattern ("${help.trim()}")`);
  const cmd = (await page.evaluate(() => window.__ez.challenge().answers[0])).split(' ')[0];
  await page.keyboard.type(cmd[0]); await page.keyboard.press('Tab');
  check(await page.inputValue('#ez-input') === `${cmd} `, `Tab finishes the command name ("${cmd[0]}" → "${cmd} ")`);
  check(await page.evaluate(() => window.__ez.inv.tab) === 0, 'Tab used one charge');
  await page.keyboard.press('Enter'); // a command name with nothing after it beats nothing in this level
  await phase(page, 'missed', 5000);
  check(await page.evaluate(() => window.__ez.inv.sudo) === 1, 'the first miss does not use the shield');
  await page.keyboard.press('Enter'); await phase(page, 'combat');
  await typeAndRun(page, 'ls');
  await phase(page, 'missed', 5000);
  check(/sudo shield caught it/.test(await page.evaluate(() => window.__ez.layer)), 'sudo shield saves the level on a second miss');
  check(await page.evaluate(() => window.__ez.inv.sudo) === 0, 'the shield is used up');
  await page.keyboard.press('Enter'); await phase(page, 'combat');
  await page.evaluate(() => window.__ez.setTimeLeft(0.05));
  await phase(page, 'dead', 5000);
  check(true, 'without a shield the next miss is a death');

  // ---------------------------------------------------------------- pause, quit and the run review
  await page.keyboard.press('Enter'); await phase(page, 'intro'); await page.keyboard.press('Enter'); await phase(page, 'combat');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.modal');
  check(await page.locator('.modal button', { hasText: 'How to play' }).count() === 1, 'pause has How to play');
  const t1 = await page.evaluate(() => window.__ez.timeLeft); await page.waitForTimeout(700);
  const t2 = await page.evaluate(() => window.__ez.timeLeft);
  check(Math.abs(t1 - t2) < 0.01, 'Esc pauses and the clock stops');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  check(await page.locator('.modal').count() === 0 && await page.evaluate(() => window.__ez.timeLeft) < t2, 'Esc resumes');
  await page.keyboard.press('Escape'); await page.waitForSelector('.modal');
  await page.locator('.modal button', { hasText: 'Quit to title' }).click();
  await phase(page, 'review');
  layer = await page.evaluate(() => window.__ez.layer);
  console.log(`     run review: ${layer.slice(0, 400)}`);
  check(/You can now/.test(layer) && /Right: mkdir \S+/.test(layer) && /Go deeper/.test(layer) && /Next here: World 2/.test(layer), 'quitting shows the run review: what you can do now, each miss with the right answer, the next step');
  await shot(page, `play-${MODE}-review`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__ez.screen === 'title');

  // ---------------------------------------------------------------- practice room
  await page.locator('#ez-practice').click();
  await page.waitForFunction(() => window.__ez.screen === 'practice');
  await page.locator('.plist button', { hasText: 'show hidden files' }).click();
  await page.keyboard.type('ls'); await page.keyboard.press('Enter');
  check(/hidden files start with a dot/.test(await page.locator('.practice .note').textContent()), 'Practice: a miss explains, no death, no timer');
  check(await page.locator('.practice .timer').count() === 0, 'Practice has no timer');
  await page.fill('#ez-input', ''); await page.keyboard.type('ls --almost-all'); await page.keyboard.press('Enter');
  check(/Exit 0/.test(await page.locator('.practice .note').textContent()), 'Practice: ls --almost-all wins');
  await page.locator('.plist button', { hasText: 'Free shell' }).click();
  await page.keyboard.type('mkdir den && cd den && pwd'); await page.keyboard.press('Enter');
  check((await page.locator('.practice .out').textContent()).includes('/home/op/den'), 'Practice free shell runs anything');
  await shot(page, `play-${MODE}-practice`);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__ez.screen === 'title');

  // ---------------------------------------------------------------- settings
  await page.locator('#ez-settings').click();
  // this page started with #q=low, so the switch is on: turn it off, then on again
  check(await page.getAttribute('#ez-lowGraphics', 'aria-checked') === 'true', 'Low graphics switch shows on (#q=low)');
  await page.locator('#ez-lowGraphics').click();
  let q = await page.evaluate(() => window.__ez.quality);
  check(q.bloom && q.blur && q.shadows, 'Low graphics off: blur, shadows and bloom on');
  await page.locator('#ez-lowGraphics').click();
  q = await page.evaluate(() => window.__ez.quality);
  check(!q.bloom && !q.blur && !q.shadows, 'Low graphics on: blur, shadows and bloom off');
  const other = MODE === 'easy' ? 'Expert' : 'Easy';
  await page.locator('.modal .seg button', { hasText: other }).first().click();
  check(await page.evaluate(() => localStorage.getItem('command-quest.mode')) === other.toLowerCase(), `mode switch is stored in localStorage (${other.toLowerCase()})`);
  await page.goto(page.url().replace('q=low', '')); await page.waitForFunction(() => window.__ez && window.__ez.frames > 2);
  check(await page.evaluate(() => window.__ez.mode) === other.toLowerCase(), 'mode survives a reload');

  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
