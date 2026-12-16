// Every size from a phone to a big desktop, in one theme (argv: light | dark), full graphics:
// the title and a fight fit, nothing scrolls sideways, text stays readable, touch targets are big
// enough, and the HUD never covers the terminal. Screenshots go to shots/ (JPEG, ≤ 1000 px wide).
const { launch, open, phase, shot, check, done } = require('./lib.cjs');
const THEME = process.argv[2] === 'dark' ? 'dark' : 'light';
const SIZES = [[390, 844], [844, 390], [768, 1024], [1024, 768], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]];

async function layoutChecks(page, label, where) {
  const r = await page.evaluate((sel) => {
    const vw = innerWidth, vh = innerHeight;
    const out = { sideways: document.documentElement.scrollWidth > vw + 1, small: [], targets: [], off: [] };
    const root = document.querySelector(sel) || document.body;
    for (const el of root.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (hasText && parseFloat(cs.fontSize) < 12) out.small.push(`${el.className || el.tagName} ${cs.fontSize}`);
      if ((el.tagName === 'BUTTON' || el.tagName === 'INPUT') && !el.disabled && el.type !== 'range' && (rect.width < 44 || rect.height < 40) && !el.closest('.plist')) out.targets.push(`${el.className || el.id || el.tagName} ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      if (hasText && (rect.right > vw + 1 || rect.left < -1) && !el.closest('.ghost')) out.off.push(`${el.className || el.tagName}`);
    }
    return out;
  }, where);
  check(!r.sideways, `${label}: no sideways scroll`);
  check(r.small.length === 0, `${label}: no text under 12 px${r.small.length ? `: ${r.small.slice(0, 4).join(', ')}` : ''}`);
  check(r.targets.length === 0, `${label}: buttons at least 44 px${r.targets.length ? `: ${r.targets.slice(0, 4).join(', ')}` : ''}`);
  check(r.off.length === 0, `${label}: no text off the sides${r.off.length ? `: ${r.off.slice(0, 4).join(', ')}` : ''}`);
}

(async () => {
  const browser = await launch();
  for (const [w, h] of SIZES) {
    const tag = `${THEME}-${w}x${h}`;
    const { page, ctx, errors } = await open(browser, { width: w, height: h, theme: THEME, mode: 'easy' });
    await page.waitForTimeout(800);
    check(await page.evaluate(() => window.__ez.theme) === THEME, `${tag}: ${THEME} theme`);
    const play = await page.locator('#ez-play').boundingBox();
    check(play && play.y >= 0 && play.y + play.height <= h, `${tag}: Play button visible without scrolling`);
    await layoutChecks(page, `${tag} title`, '.title');
    await shot(page, `sizes-${tag}-title`);
    await page.keyboard.press('Enter'); await phase(page, 'intro'); await page.keyboard.press('Enter');
    await phase(page, 'combat', 180000); // software WebGL at full graphics is slow on big windows
    // wait for the camera push and the terminal rise to finish (slow in software WebGL on big windows)
    await page.waitForFunction(() => window.__ez.settled, null, { timeout: 120000, polling: 200 });
    await page.keyboard.type('pw');
    const box = await page.evaluate(() => {
      const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
      return { input: r('#ez-input'), prompt: r('.combat .prompt'), term: r('.combat .term'), hud: r('.hud .where'), inv: r('.hud .inv'), fs: parseFloat(getComputedStyle(document.getElementById('ez-input')).fontSize) };
    });
    check(box.input.bottom <= h && box.input.top >= 0 && box.input.right <= w, `${tag}: command line inside the window`);
    check(box.prompt.top >= 0, `${tag}: prompt visible`);
    check(box.hud.bottom < box.term.top && box.inv.bottom < box.term.top, `${tag}: HUD does not cover the terminal`);
    check(box.fs >= 16, `${tag}: command font ${box.fs} px (≥ 16)`);
    await layoutChecks(page, `${tag} combat`, '#ui');
    const scr = await page.evaluate(() => window.__ez.quality);
    check(scr.bloom && scr.blur && scr.shadows, `${tag}: full graphics (blur, shadows, bloom)`);
    await shot(page, `sizes-${tag}-combat`);
    check(errors.length === 0, `${tag}: no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    await ctx.close();
  }
  // one low-graphics look for comparison
  const { page, ctx } = await open(browser, { width: 1366, height: 768, theme: THEME, low: true });
  await page.waitForTimeout(600);
  const q = await page.evaluate(() => window.__ez.quality);
  check(!q.bloom && !q.blur && !q.shadows, `${THEME} low graphics: blur, shadows and bloom off`);
  await shot(page, `sizes-${THEME}-low-title`);
  await ctx.close();
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
