// Shared helpers for the headless checks (Playwright + headless Chromium, software WebGL).
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const GAME = path.join(ROOT, 'command-quest.html');
const GAME_URL = `file://${GAME}`;
/** The general edition: same game, no Red Hat logo or fonts. */
const GAME_OPEN = path.join(ROOT, 'command-quest-open.html');
const SHOTS = path.join(ROOT, 'shots');

async function launch() {
  if (!fs.existsSync(GAME)) throw new Error('command-quest.html missing: run npm run build first');
  return chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--autoplay-policy=no-user-gesture-required'] });
}

/** A page with the game loaded; `mode` is stored before the first script runs. */
async function open(browser, { width = 1280, height = 720, mode = 'easy', theme = 'light', fast = true, low = false, extra = '', file = GAME, attract = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, offline: true, colorScheme: theme });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  // seed the mode once per tab, so a reload keeps whatever the game stored
  await page.addInitScript((m) => { try { if (!sessionStorage.getItem('ez-seeded')) { localStorage.setItem('command-quest.mode', m); sessionStorage.setItem('ez-seeded', '1'); } } catch {} }, mode);
  const hash = [fast ? 'fast=1' : '', `theme=${theme}`, low ? 'q=low' : '', attract ? '' : 'attract=0', extra].filter(Boolean).join('&');
  await page.goto(`file://${file}#${hash}`);
  await waitFrames(page, 3);
  return { page, ctx, errors };
}

async function waitFrames(page, n = 4, timeout = 90000) {
  await page.waitForFunction((k) => window.__ez && window.__ez.frames >= k, n, { timeout, polling: 100 });
}
async function phase(page, want, timeout = 60000) {
  const list = Array.isArray(want) ? want : [want];
  await page.waitForFunction((l) => l.includes(window.__ez.phase), list, { timeout, polling: 50 });
  return page.evaluate(() => window.__ez.phase);
}

/** Screenshot to shots/<name>.jpg, downscaled to at most 1000 px wide. */
async function shot(page, name) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const file = path.join(SHOTS, `${name}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 80 });
  try { execFileSync('magick', [file, '-resize', '1000x1000>', '-quality', '78', file]); } catch { /* keep the original */ }
  return file;
}

let failures = 0;
function check(ok, msg) { console.log(`${ok ? 'ok  ' : 'FAIL'} ${msg}`); if (!ok) failures++; }
function done() { if (failures) { console.log(`${failures} check(s) failed`); process.exitCode = 1; } else console.log('all checks passed'); }

module.exports = { ROOT, GAME, GAME_OPEN, GAME_URL, SHOTS, launch, open, waitFrames, phase, shot, check, done };
