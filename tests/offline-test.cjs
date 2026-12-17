// Offline and security checks: strict CSP, no network APIs or web URLs in the file, the build guard
// really fails on a network API, and a session (title, a fight, a death, practice, settings) makes
// zero network requests with no CSP violations or page errors.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT, GAME, GAME_OPEN, launch, open, phase, check, done } = require('./lib.cjs');

(async () => {
  for (const file of [GAME, GAME_OPEN]) {
    const name = require('path').basename(file);
    const html = fs.readFileSync(file, 'utf8');
    for (const w of ['fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource']) check(!new RegExp(`\\b${w}\\b`).test(html), `${name}: no ${w} in the built file`);
    const urls = [...html.matchAll(/https?:\/\/[^\s"'`<>)\\]*/g)].map((m) => m[0]).filter((u) => !u.startsWith('http://www.w3.org/'));
    check(urls.length === 0, `${name}: no web URLs except W3C namespaces${urls.length ? `: ${urls.join(', ')}` : ''}`);
    check(!/\beval\(|new Function\(/.test(html), `${name}: no eval or new Function`);
    check(/<meta http-equiv="Content-Security-Policy" content="default-src 'none';/.test(html), `${name}: CSP meta tag present with default-src 'none'`);
    check(/connect-src 'none'/.test(html) && !/unsafe-inline|unsafe-eval/.test(html), `${name}: connect-src 'none', no unsafe-inline or unsafe-eval`);
    const mb = fs.statSync(file).size / 1024 / 1024;
    check(mb < 15, `${name}: size ${mb.toFixed(2)} MB (budget 15 MB)`);
  }

  // the guard: a scratch copy of the build with each network API added must fail postbuild
  const dist = path.join(ROOT, 'dist', 'index.html');
  if (fs.existsSync(dist)) {
    const base = path.join(os.homedir(), '.cache', 'command-quest-build');
    fs.mkdirSync(base, { recursive: true }); // a fresh machine has no such folder yet
    const scratch = fs.mkdtempSync(path.join(base, 'guard-'));
    try {
      for (const w of ['fetch("x")', 'new XMLHttpRequest()', 'new WebSocket("x")', 'navigator.sendBeacon("x")', 'new EventSource("x")']) {
        const bad = path.join(scratch, 'bad.html');
        fs.writeFileSync(bad, fs.readFileSync(dist, 'utf8').replace('</script>', `;${w}</script>`));
        const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'postbuild.mjs'), bad, path.join(scratch, 'out.html')], { encoding: 'utf8' });
        check(r.status !== 0 && /Network APIs found/.test(r.stderr), `build fails when the code contains ${w}`);
      }
      const r = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'postbuild.mjs'), dist, path.join(scratch, 'out.html')], { encoding: 'utf8' });
      check(r.status === 0, 'and passes on the real build');
    } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
  } else check(false, 'dist/index.html missing: run npm run build');

  const browser = await launch();
  const { page, ctx, errors } = await open(browser, { low: true });
  const requests = [];
  ctx.on('request', (r) => { const u = r.url(); if (!u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:')) requests.push(u); });
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  await page.reload(); await page.waitForFunction(() => window.__ez && window.__ez.frames > 2);
  await page.keyboard.press('Enter'); await phase(page, 'intro'); await page.keyboard.press('Enter');
  await phase(page, 'combat');
  await page.keyboard.type('pwd'); await page.keyboard.press('Enter');
  await phase(page, 'combat', 30000);
  await page.keyboard.type('nope'); await page.keyboard.press('Enter');
  await phase(page, 'missed');
  await page.keyboard.press('Enter'); await phase(page, 'combat');
  await page.keyboard.type('nope'); await page.keyboard.press('Enter');
  await phase(page, 'dead');
  await page.keyboard.press('Enter'); await phase(page, 'intro');
  await page.keyboard.press('Escape'); await page.waitForSelector('.modal').catch(() => {});
  await page.evaluate(() => { const b = [...document.querySelectorAll('.modal button')].find((x) => /Quit/.test(x.textContent)); b && b.click(); });
  await phase(page, 'review'); await page.keyboard.press('Enter'); // quitting shows the run review first
  await page.waitForFunction(() => window.__ez.screen === 'title');
  await page.locator('#ez-practice').click();
  await page.keyboard.type('ls -la'); await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.locator('#ez-settings').click(); await page.keyboard.press('Escape');
  const csp = await page.evaluate(() => window.__csp);
  check(csp.length === 0, `no CSP violations${csp.length ? `: ${csp.join(' | ')}` : ''}`);
  check(requests.length === 0, `zero network requests${requests.length ? `: ${requests.join(', ')}` : ''}`);
  check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
  // the general edition: same strict CSP, no violations, no requests through a first fight
  {
    const o = await open(browser, { low: true, file: GAME_OPEN });
    const req = [];
    o.ctx.on('request', (r) => { const u = r.url(); if (!u.startsWith('file://') && !u.startsWith('data:') && !u.startsWith('blob:')) req.push(u); });
    await o.page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`)); });
    await o.page.reload(); await o.page.waitForFunction(() => window.__ez && window.__ez.frames > 2);
    await o.page.keyboard.press('Enter'); await phase(o.page, 'intro'); await o.page.keyboard.press('Enter');
    await phase(o.page, 'combat');
    const v = await o.page.evaluate(() => window.__csp);
    check(v.length === 0 && req.length === 0 && o.errors.length === 0, `general edition: no CSP violations, requests or page errors${[...v, ...req, ...o.errors].length ? `: ${[...v, ...req, ...o.errors].join(' | ')}` : ''}`);
  }
  await browser.close();
  done();
})().catch((e) => { console.error(e); process.exit(1); });
