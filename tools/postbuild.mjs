// Turns dist/index.html into command-quest.html: adds a hash-based Content Security Policy, fails on
// any network API in the code (fetch, XMLHttpRequest, WebSocket, sendBeacon, EventSource) and on
// any web URL that is not a W3C namespace identifier, and reports the size.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// optional: node tools/postbuild.mjs <in.html> <out.html> (the guard test uses this on a scratch copy)
const inFile = process.argv[2] ?? path.join(root, 'dist/index.html');
const out = process.argv[3] ?? path.join(root, 'command-quest.html');
let html = readFileSync(inFile, 'utf8');

export const BANNED = ['fetch', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource'];
const banned = [];
for (const word of BANNED) {
  for (const m of html.matchAll(new RegExp(`\\b${word}\\b`, 'g'))) banned.push(`${word}  …${html.slice(Math.max(0, m.index - 50), m.index + 50).replace(/\s+/g, ' ')}…`);
}
if (banned.length) { console.error(`Network APIs found in the build (not allowed):\n${banned.join('\n')}`); process.exit(1); }

const sha = (s) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\b[^>]*>/gi)].map((m) => m[1]);
const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\b[^>]*>/gi)].map((m) => m[1]);
if (scripts.length === 0) throw new Error('no inline script found');
if (/<script\b[^>]*\bsrc=/i.test(html) || /<link\b[^>]*rel="?stylesheet/i.test(html)) throw new Error('external script or stylesheet left in the build');

const csp = [
  "default-src 'none'",
  `script-src ${scripts.map(sha).join(' ')}`,
  `style-src ${styles.map(sha).join(' ')}`,
  'img-src data: blob:',
  'font-src data:',
  "connect-src 'none'",
  "media-src 'none'",
  "object-src 'none'",
  "worker-src 'none'",
  "frame-src 'none'",
  "manifest-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');
if (!html.includes('<!--CSP-->')) throw new Error('CSP placeholder missing from index.html');
html = html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${csp}">`);

const ALLOWED = new Set(['http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xhtml', 'http://www.w3.org/1999/xlink', 'http://www.w3.org/1998/Math/MathML', 'http://www.w3.org/XML/1998/namespace', 'http://www.w3.org/2000/xmlns/']);
const bad = [];
for (const m of html.matchAll(/https?:\/\/[^\s"'`<>)\\]*/g)) if (!ALLOWED.has(m[0])) bad.push(`${m[0]}  …${html.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ')}…`);
if (bad.length) { console.error(`Disallowed URLs in the build:\n${bad.join('\n')}`); process.exit(1); }

writeFileSync(out, html);
const bytes = Buffer.byteLength(html);
console.log(`${path.basename(out)}: ${(bytes / 1024 / 1024).toFixed(2)} MB (${bytes} bytes); budget 15 MB`);
if (bytes > 15 * 1024 * 1024) { console.error('over the 15 MB budget'); process.exit(1); }
