// Runs every test group as its own process, two at a time (EZ_JOBS=n to change), and prints each
// group's time and result. Pass group names to run only some: node tests/run-all.cjs unit offline
const { spawn } = require('child_process');
const path = require('path');
const T = (f, ...a) => [path.join(__dirname, f), ...a];
const GROUPS = {
  unit: ['--test', ...['shell', 'judge', 'content', 'learning', 'real-shell', 'real-tools', 'tools'].map((n) => path.join(__dirname, `${n}.test.ts`))],
  mutation: T('mutation.mjs'),
  offline: T('offline-test.cjs'),
  'play-easy': T('play-test.cjs', 'easy'),
  'play-expert': T('play-test.cjs', 'expert'),
  'sizes-light': T('sizes-test.cjs', 'light'),
  'sizes-dark': T('sizes-test.cjs', 'dark'),
  editions: T('editions-test.cjs'),
  demo: T('demo-test.cjs'),
  'demo-open': T('demo-test.cjs', path.join(__dirname, '..', 'command-quest-open.html')),
  learning: T('learning-test.cjs'),
  'learning-open': T('learning-test.cjs', path.join(__dirname, '..', 'command-quest-open.html')),
  worlds: T('worlds-test.cjs'),
  'worlds-open': T('worlds-test.cjs', '--mode', 'expert', '--theme', 'dark', '--file', path.join(__dirname, '..', 'command-quest-open.html')),
};
const want = process.argv.slice(2); const names = want.length ? want : Object.keys(GROUPS);
for (const n of names) if (!GROUPS[n]) { console.error(`unknown group ${n}; groups: ${Object.keys(GROUPS).join(', ')}`); process.exit(2); }
const jobs = Math.max(1, +process.env.EZ_JOBS || 2), queue = [...names], results = [];
const t0 = Date.now();
const run = () => new Promise((resolve) => {
  const next = () => {
    const n = queue.shift(); if (!n) return resolve();
    const start = Date.now(), log = [];
    const child = spawn(process.execPath, GROUPS[n], { stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (d) => log.push(d)); child.stderr.on('data', (d) => log.push(d));
    child.on('close', (code) => {
      const secs = Math.round((Date.now() - start) / 1000), text = Buffer.concat(log).toString();
      results.push({ n, code, secs });
      console.log(`\n===== ${n}: ${code === 0 ? 'passed' : 'FAILED'} in ${secs} s =====`);
      if (code !== 0 || process.env.EZ_VERBOSE) console.log(text); else console.log(text.trim().split('\n').slice(-3).join('\n'));
      next();
    });
  };
  next();
});
Promise.all(Array.from({ length: Math.min(jobs, names.length) }, run)).then(() => {
  console.log(`\n${results.map((r) => `${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.n} (${r.secs} s)`).join('\n')}\ntotal ${Math.round((Date.now() - t0) / 1000)} s`);
  if (results.some((r) => r.code !== 0)) process.exitCode = 1;
});
