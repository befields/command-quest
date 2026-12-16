// The two editions built from one source: command-quest.html (Red Hat: official logo, Red Hat
// fonts, trademark line) and command-quest-open.html (general: none of them). Checks the bytes of
// each file, then what each shows in light and dark, on a phone and a desktop.
const fs = require('fs');
const { launch, open, phase, shot, check, done, GAME, GAME_OPEN } = require('./lib.cjs');

const rh = fs.readFileSync(GAME, 'utf8');
const gen = fs.readFileSync(GAME_OPEN, 'utf8');
const count = (s, re) => (s.match(re) || []).length;
const LOGO = /data:image\/svg\+xml;base64,/g, FONT = /data:font\/otf;base64,/g;

check(count(rh, LOGO) === 2, `Red Hat edition carries both official logo files (got ${count(rh, LOGO)})`);
check(count(rh, FONT) === 6, `Red Hat edition carries the six Red Hat font files (got ${count(rh, FONT)})`);
check(rh.includes('trademarks of Red Hat, Inc.'), 'Red Hat edition has the trademark line');
check(count(gen, LOGO) === 0, 'general edition has no logo image');
check(count(gen, FONT) === 0, 'general edition has no Red Hat fonts');
check(!/red\s?hat/i.test(gen), 'general edition never says "Red Hat"');
// the official logo files are inlined unchanged (the sanitizer found nothing to remove)
for (const f of ['redhat-logo.svg', 'redhat-logo-reverse.svg']) {
  const b64 = Buffer.from(fs.readFileSync(require('path').join(__dirname, '..', 'assets', 'brand', f), 'utf8'), 'utf8').toString('base64');
  check(rh.includes(b64), `${f} is inlined byte for byte`);
}

(async () => {
  const b = await launch();
  for (const theme of ['light', 'dark']) {
    for (const [w, hgt] of [[390, 844], [1920, 1080]]) {
      // Red Hat edition
      {
        const { page, errors, ctx } = await open(b, { theme, width: w, height: hgt });
        await page.waitForTimeout(600);
        const r = await page.evaluate(async () => {
          await document.fonts.ready;
          const vis = (el) => { if (!el) return null; const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== 'none' && b.height > 0 ? { h: b.height, l: b.left, r: b.right } : null; };
          const wrap = document.querySelector('.rhlogo-title');
          return {
            edition: document.documentElement.dataset.edition,
            standard: vis(wrap && wrap.querySelector('img.standard')),
            reverse: vis(wrap && wrap.querySelector('img.reverse')),
            card: (() => { const c = wrap && wrap.closest('.card'); const b = c && c.getBoundingClientRect(); return b ? { l: b.left, r: b.right } : null; })(),
            text: document.fonts.check('16px "Red Hat Text"'), display: document.fonts.check('900 32px "Red Hat Display"'), mono: document.fonts.check('16px "Red Hat Mono"'),
            body: getComputedStyle(document.body).fontFamily,
            trademark: (document.querySelector('.trademark') || {}).textContent || '',
          };
        });
        const tag = `redhat ${theme} ${w}x${hgt}`;
        check(r.edition === 'redhat', `${tag}: edition is redhat`);
        const shown = theme === 'dark' ? r.reverse : r.standard, hidden = theme === 'dark' ? r.standard : r.reverse;
        check(!!shown && !hidden, `${tag}: shows the ${theme === 'dark' ? 'reverse' : 'standard'} logo only`);
        check(!!shown && shown.h >= 24, `${tag}: logo at least 24 px tall (${shown && shown.h.toFixed(1)})`);
        check(!!shown && !!r.card && shown.l >= r.card.l && shown.r <= r.card.r && shown.l >= 0 && shown.r <= w, `${tag}: logo inside its card and the window`);
        check(r.text && r.display && r.mono, `${tag}: Red Hat Text, Display and Mono loaded`);
        check(/Red Hat Text/.test(r.body), `${tag}: body text uses Red Hat Text`);
        check(/trademarks of Red Hat/.test(r.trademark), `${tag}: trademark line shown`);
        await shot(page, `edition-redhat-${theme}-${w}x${hgt}`);
        check(errors.length === 0, `${tag}: no page errors ${errors.join(' | ')}`);
        await ctx.close();
      }
      // general edition
      {
        const { page, errors, ctx } = await open(b, { theme, width: w, height: hgt, file: GAME_OPEN });
        await page.waitForTimeout(600);
        const r = await page.evaluate(() => ({
          edition: document.documentElement.dataset.edition,
          logos: document.querySelectorAll('.rhlogo, img').length,
          body: getComputedStyle(document.body).fontFamily,
          says: /red\s?hat/i.test(document.body.innerText),
        }));
        const tag = `open ${theme} ${w}x${hgt}`;
        check(r.edition === 'open', `${tag}: edition is open`);
        check(r.logos === 0, `${tag}: no logo or image on the page`);
        check(!/Red Hat/.test(r.body) && !r.says, `${tag}: no Red Hat font or wording`);
        await shot(page, `edition-open-${theme}-${w}x${hgt}`);
        check(errors.length === 0, `${tag}: no page errors ${errors.join(' | ')}`);
        await ctx.close();
      }
    }
  }
  // the general edition plays: start Level 1 and win the first fight
  {
    const { page, errors, ctx } = await open(b, { file: GAME_OPEN });
    await page.keyboard.press('Enter'); await phase(page, 'intro'); await page.keyboard.press('Enter');
    await phase(page, 'combat', 120000);
    const c = await page.evaluate(() => window.__ez.challenge());
    await page.keyboard.type(c.answers[0]); await page.keyboard.press('Enter');
    await phase(page, ['kill', 'walk', 'spawn', 'combat'], 30000);
    check(await page.evaluate(() => window.__ez.enemy) >= 0, 'general edition: a fight is won');
    check(errors.length === 0, `general edition play: no page errors ${errors.join(' | ')}`);
    await ctx.close();
  }
  await b.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
