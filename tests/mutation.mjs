// Mutation check: break the simulated shell or the judge on purpose, one way at a time, in a scratch
// copy, and make sure the unit tests catch every break (the run must FAIL). The unmutated copy must
// pass first. Exits 1 if any mutant survives.
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, symlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = path.join(homedir(), '.cache', 'command-quest-build');
mkdirSync(base, { recursive: true });

const MUTANTS = [
  ['ls always shows hidden files', 'src/shell/shell.ts', "if (!name.startsWith('.') || all || almost)", 'if (true)'],
  ['ls -a ignored', 'src/shell/shell.ts', "const all = flags.has('all');", 'const all = false;'],
  ['judge ignores long format', 'src/shell/judge.ts', 'if (goal.long && !g.long)', 'if (false)'],
  ['judge ignores the files', 'src/shell/judge.ts', "if (a.join('\\n') !== b.join('\\n'))", 'if (false)'],
  ['judge ignores the exit status', 'src/shell/judge.ts', 'if (!okCodes.includes(result.code))', 'if (false)'],
  ['judge ignores the working directory', 'src/shell/judge.ts', 'if (expected.cwd !== before.cwd && after.cwd !== expected.cwd)', 'if (false)'],
  ['cp copies folders without -r', 'src/shell/shell.ts', "cmd === 'cp' && sn.kind === 'dir' && !recursive", 'false'],
  ['.. does nothing', 'src/shell/fs.ts', "if (s === '..') parts.pop();", "if (s === '..') { /* mutant */ }"],
  ['* matches dot names', 'src/shell/shell.ts', "if (name.startsWith('.') && !dotOk) continue;", ''],
  ['&& runs after a failure', 'src/shell/shell.ts', "(prevOp === '&&' && code !== 0)", "(prevOp === '&&' && code === 0)"],
  ['rm removes folders without -r', 'src/shell/shell.ts', "if (n.kind === 'dir') {\n        if (!flags.has('recursive')) {", "if (n.kind === 'dir') {\n        if (false) {"],
  ['mkdir -p ignored', 'src/shell/shell.ts', "      if (flags.has('parents')) {\n        let d", "      if (false) {\n        let d"],
  ['mv leaves the original', 'src/shell/shell.ts', "this.parent(srcParts)!.children.delete(srcParts[srcParts.length - 1]); this.touchParent(srcParts);", ''],
  ['~ not expanded', 'src/shell/shell.ts', 'first.text = this.home + first.text.slice(1);', 'first.text = first.text;'],
  ['cd - forgets OLDPWD', 'src/shell/shell.ts', 'this.oldpwd = this.cwd;\n', '\n'],
  ['pipes drop their input', 'src/shell/shell.ts', 'input = r.piped; code = r.code;', "input = ''; code = r.code;"],
  ['grep -v ignored', 'src/shell/text.ts', "const hit = re.test(l) !== flags.has('invert');", 'const hit = re.test(l);'],
  ['sudo does not become root', 'src/shell/shell.ts', 'const prev = this.euser; this.euser = as;', 'const prev = this.euser; this.euser = prev;'],
  ['redirection ignores permissions', 'src/shell/shell.ts', "if (!this.can(n, 'w', this.user)) { this.err(`bash: ${name}: Permission denied`);", "if (false) { this.err(`bash: ${name}: Permission denied`);"],
];

const TESTS = ['tests/shell.test.ts', 'tests/judge.test.ts', 'tests/content.test.ts', 'tests/real-shell.test.ts', 'tests/real-tools.test.ts', 'tests/tools.test.ts'];
function runTests(dir) {
  const r = spawnSync(process.execPath, ['--test', ...TESTS], { cwd: dir, encoding: 'utf8' });
  // node 22 prints "# pass N", newer versions "ℹ pass N"
  const pass = /(?:#|ℹ) pass (\d+)/.exec(r.stdout)?.[1], fail = /(?:#|ℹ) fail (\d+)/.exec(r.stdout)?.[1];
  // the failing tests, for the log: the spec reporter's summary, or TAP's "not ok" lines
  const out = r.stdout + r.stderr, at = out.indexOf('failing tests:');
  const why = at >= 0 ? out.slice(at) : out.split('\n').filter((l) => /^\s*not ok /.test(l)).join('\n');
  return { ok: r.status === 0, pass, fail, why };
}
function scratch() {
  const dir = mkdtempSync(path.join(base, 'mutation-'));
  cpSync(path.join(root, 'src'), path.join(dir, 'src'), { recursive: true });
  cpSync(path.join(root, 'tests'), path.join(dir, 'tests'), { recursive: true });
  writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}');
  // the content test loads the enemy models, which import three
  symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'), 'dir');
  return dir;
}

const only = process.argv[2];
let survived = 0;
const clean = scratch();
const c = runTests(clean); rmSync(clean, { recursive: true, force: true });
console.log(`${c.ok ? 'ok  ' : 'FAIL'} unmutated code passes (${c.pass} passed, ${c.fail} failed)`);
if (!c.ok) { console.log(c.why); process.exit(1); }
for (const [name, file, from, to] of MUTANTS) {
  if (only && !name.includes(only)) continue;
  const dir = scratch();
  const f = path.join(dir, file); const src = readFileSync(f, 'utf8');
  if (!src.includes(from)) { console.log(`FAIL mutant "${name}": pattern not found in ${file} (update tests/mutation.mjs)`); survived++; rmSync(dir, { recursive: true, force: true }); continue; }
  writeFileSync(f, src.replace(from, to));
  const r = runTests(dir);
  rmSync(dir, { recursive: true, force: true });
  if (r.ok) survived++;
  console.log(`${r.ok ? 'FAIL survived' : 'ok   killed '} ${name} (${r.fail ?? '?'} test(s) failed)`);
}
console.log(survived ? `${survived} mutant(s) survived` : 'every mutant was caught');
process.exitCode = survived ? 1 : 0;
