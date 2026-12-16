// Judging by meaning: the typed command runs in a copy of the shell, the first accepted answer runs
// in another copy, and the two results are compared: exit status 0, the same files afterwards, the
// same working directory (when the goal moves you), and the same thing shown (what was listed, which
// file was printed, which directory was printed). So `ls -a`, `ls -la` and `ls --all` all show the
// hidden files, and `cp notes.txt /tmp` equals `cp ./notes.txt /tmp/`.

import { Shell, type RunResult, type Effect } from './shell.ts';
import { roughTokens } from './parse.ts';
import { isValidOption } from './options.ts';
import { resolve } from './fs.ts';

export type OutputGoal = 'none' | 'list' | 'show' | 'where';

export interface Goal {
  /** What must be shown: a listing, a file's contents, the working directory, or nothing. */
  output: OutputGoal;
  /** For listings: long format (-l) is required. */
  long?: boolean;
}

export interface Verdict {
  win: boolean;
  /** Short reason for a miss, in plain words. */
  reason: string;
  result: RunResult;
  /** The shell after the player's command (for showing output); the game continues from `expected`. */
  after: Shell;
  expected: Shell;
}

export function judge(before: Shell, answer: string, goal: Goal, typed: string): Verdict {
  const expected = before.clone();
  const ref = expected.run(answer);
  if (ref.code !== 0) throw new Error(`reference answer failed: ${answer}: ${ref.stderr}`);
  const after = before.clone();
  const result = after.run(typed);
  const miss = (reason: string): Verdict => ({ win: false, reason, result, after, expected });

  if (typed.trim() === '') return miss('Nothing was typed.');
  if (result.code !== 0) return miss(`The command failed (exit status ${result.code}). Exit 0 means success.`);

  const a = after.fs.snapshot(), b = expected.fs.snapshot();
  if (a.join('\n') !== b.join('\n')) {
    const extra = a.filter((x) => !b.includes(x)).map(label), missing = b.filter((x) => !a.includes(x)).map(label);
    const parts: string[] = [];
    if (missing.length) parts.push(`missing ${missing.slice(0, 2).join(', ')}`);
    if (extra.length) parts.push(`unexpected ${extra.slice(0, 2).join(', ')}`);
    return miss(`The files don't match the goal: ${parts.join('; ')}.`);
  }
  if (expected.cwd !== before.cwd && after.cwd !== expected.cwd) return miss(`You should end up in ${expected.cwd}, but you are in ${after.cwd}.`);

  if (goal.output === 'list') {
    const want = ref.effects.filter(isList), got = result.effects.filter(isList);
    for (const w of want) {
      const g = got.find((x) => x.path === w.path);
      if (!g) return miss(`${w.path} wasn't listed.`);
      const wn = new Set(w.names.filter(notDots)), gn = new Set(g.names.filter(notDots));
      const lacking = [...wn].filter((n) => !gn.has(n));
      if (lacking.length) return miss(`The listing is missing ${lacking.slice(0, 3).join(', ')}${lacking.some((n) => n.startsWith('.')) ? ' (hidden files start with a dot)' : ''}.`);
      const extra = [...gn].filter((n) => !wn.has(n) && !n.startsWith('.'));
      if (extra.length) return miss(`The listing shows ${extra[0]}, which isn't in ${w.path}.`);
      if (goal.long && !g.long) return miss('The goal asks for long format (details like permissions and sizes).');
    }
  } else if (goal.output === 'show') {
    const want = ref.effects.filter(isShow).map((e) => e.path), got = result.effects.filter(isShow).map((e) => e.path);
    for (const w of want) if (!got.includes(w)) return miss(`${w} wasn't shown.`);
  } else if (goal.output === 'where') {
    const want = ref.effects.find((e) => e.kind === 'where');
    if (!result.effects.some((e) => e.kind === 'where' && e.path === want?.path)) return miss('The working directory wasn\'t printed.');
  }
  return { win: true, reason: '', result, after, expected };
}

const isList = (e: Effect): e is Extract<Effect, { kind: 'list' }> => e.kind === 'list';
const isShow = (e: Effect): e is Extract<Effect, { kind: 'show' }> => e.kind === 'show';
const notDots = (n: string) => n !== '.' && n !== '..';
const label = (snap: string) => snap.split('\t')[0];

/**
 * Typing feedback: is the token that ends at `line.length` (the player just pressed space or Enter)
 * a good one? A command this challenge uses, an option that command accepts, or a path that exists
 * (or, for the last operand of cp/mv and for mkdir, a new name in a folder that exists).
 */
export function tokenHit(before: Shell, commands: string[], line: string): boolean {
  const toks = roughTokens(line);
  const t = toks[toks.length - 1];
  if (!t || t.end !== line.length) return false;
  let cmdTok: string | undefined;
  for (let i = toks.length - 1; i >= 0; i--) if (toks[i].afterOp) { cmdTok = toks[i].text; break; }
  if (t.afterOp) return commands.includes(t.text);
  if (!cmdTok || !commands.includes(cmdTok)) return false;
  if (t.text.startsWith('-') && t.text !== '-') return isValidOption(cmdTok, t.text);
  if (cmdTok === 'cd' && t.text === '-') return before.oldpwd !== null;
  const p = t.text.replace(/^~(?=\/|$)/, before.home);
  const sh = before;
  if (/[*?[]/.test(p)) {
    const words = sh.expand({ segs: [{ text: p, quoted: false, dq: false }] });
    return words.length > 0 && words[0] !== p;
  }
  const parts = resolve(sh.cwd, p);
  if (sh.fs.get(parts)) return true;
  if (['mkdir', 'cp', 'mv'].includes(cmdTok)) { const par = sh.fs.get(parts.slice(0, -1)); return !!par && par.kind === 'dir'; }
  return false;
}
