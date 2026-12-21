// Judging by meaning: the typed command runs in a copy of the shell, the first accepted answer runs
// in another copy, and the two results are compared: exit status 0, the same files afterwards, the
// same working directory (when the goal moves you), and the same thing shown (what was listed, which
// file was printed, which directory was printed). So `ls -a`, `ls -la` and `ls --all` all show the
// hidden files, and `cp notes.txt /tmp` equals `cp ./notes.txt /tmp/`.

import { Shell, type RunResult, type Effect } from './shell.ts';
import { roughTokens } from './parse.ts';
import { isValidOption } from './options.ts';
import { resolve } from './fs.ts';
import { USERS, GROUPS } from './users.ts';
import { REPO } from './system.ts';

export type OutputGoal = 'none' | 'list' | 'show' | 'where' | 'text' | 'query';

export interface Goal {
  /** What must be shown: a listing, a file's contents, the working directory, some text (the
   *  output of a pipeline), a look at a service or package, or nothing. */
  output: OutputGoal;
  /** For listings: long format (-l) is required. */
  long?: boolean;
  /** For text: the same text exactly, the same lines in any order, or the same first number. */
  match?: 'exact' | 'lines' | 'number';
  /** Exit statuses that count as success (default: 0 only). systemctl status of a stopped service exits 3. */
  codes?: number[];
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
  const okCodes = goal.codes ?? [0];
  if (!okCodes.includes(ref.code)) throw new Error(`reference answer failed: ${answer}: ${ref.stderr}`);
  const after = before.clone();
  const result = after.run(typed);
  const miss = (reason: string): Verdict => ({ win: false, reason, result, after, expected });

  if (typed.trim() === '') return miss('Nothing was typed.');
  if (!okCodes.includes(result.code)) return miss(okCodes.includes(0) ? `The command failed (exit status ${result.code}). Exit 0 means success.` : `That ended with exit status ${result.code}. For this job the expected status is ${okCodes.join(' or ')}.`);

  const a = after.snapshot(), b = expected.snapshot();
  if (a.join('\n') !== b.join('\n')) {
    const aMap = new Map(a.map((x) => [label(x), x])), bMap = new Map(b.map((x) => [label(x), x]));
    const missing = [...bMap.keys()].filter((k) => !aMap.has(k)), extra = [...aMap.keys()].filter((k) => !bMap.has(k));
    const changed = [...bMap.keys()].filter((k) => aMap.has(k) && aMap.get(k) !== bMap.get(k));
    const pkg = missing.find((k) => k.startsWith('package ')) ?? extra.find((k) => k.startsWith('package '));
    if (pkg) return miss(missing.includes(pkg) ? `The package ${pkg.slice(8)} should be installed.` : `The package ${pkg.slice(8)} shouldn't be installed.`);
    const svc = changed.find((k) => k.startsWith('service ')) ?? missing.find((k) => k.startsWith('service ')) ?? extra.find((k) => k.startsWith('service '));
    if (svc) {
      const state = (x?: string) => (x ? x.split('\t')[1].replace(' ', ' and ') : 'not installed');
      return miss(`${svc.slice(8)} should be ${state(bMap.get(svc))}, but it is ${state(aMap.get(svc))}.`);
    }
    const parts: string[] = [];
    if (missing.length) parts.push(`missing ${missing.slice(0, 2).join(', ')}`);
    if (extra.length) parts.push(`unexpected ${extra.slice(0, 2).join(', ')}`);
    if (!parts.length && changed.length) {
      const k = changed[0], [, am, ac] = aMap.get(k)!.split('\t'), [, bm, bc] = bMap.get(k)!.split('\t');
      if (am !== bm) {
        const [ao, amode] = am.split(' '), [bo, bmode] = bm.split(' ');
        if (ao !== bo) return miss(`${k} should belong to ${bo}, but it belongs to ${ao}.`);
        return miss(`${k} should have mode ${bmode.slice(1)} (${perms(bmode)}), but it has ${amode.slice(1)} (${perms(amode)}).`);
      }
      if (ac !== bc) return miss(`${k} doesn't have the right contents.`);
    }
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
  } else if (goal.output === 'text') {
    const want = ref.stdout, got = result.stdout;
    const m = goal.match ?? 'exact';
    if (m === 'number') {
      const wn = /-?\d+/.exec(want)?.[0], gn = /-?\d+/.exec(got)?.[0];
      if (wn !== gn) return miss(gn === undefined ? `The goal wants a number (${wn ? 'a count' : 'one'}), and nothing like it was printed.` : `It printed ${gn}, but the answer is a different number.`);
    } else {
      const wl = want.split('\n'), gl = got.split('\n');
      const same = m === 'lines' ? [...wl].sort().join('\n') === [...gl].sort().join('\n') : want === got;
      if (!same) {
        if (got === '') return miss('Nothing was printed, but the goal wants output.');
        const lack = wl.filter((l) => !gl.includes(l));
        if (lack.length) return miss(`The output is missing a line like "${lack[0].slice(0, 48)}"${wl.length !== gl.length ? ` (${gl.length} line${gl.length === 1 ? '' : 's'} printed, ${wl.length} wanted)` : ''}.`);
        const extra = gl.filter((l) => !wl.includes(l));
        if (extra.length) return miss(`The output has a line the goal doesn't want: "${extra[0].slice(0, 48)}".`);
        return miss('The right lines, but not in the order the goal asks for.');
      }
    }
  } else if (goal.output === 'query') {
    for (const w of ref.effects.filter(isQuery)) {
      if (!result.effects.some((e) => e.kind === 'query' && e.what === w.what && e.name === w.name)) return miss(`That didn't look at the ${w.what} ${w.name}.`);
    }
  } else if (goal.output === 'where') {
    const want = ref.effects.find((e) => e.kind === 'where');
    if (!result.effects.some((e) => e.kind === 'where' && e.path === want?.path)) return miss('The working directory wasn\'t printed.');
  }
  return { win: true, reason: '', result, after, expected };
}

const isList = (e: Effect): e is Extract<Effect, { kind: 'list' }> => e.kind === 'list';
const isShow = (e: Effect): e is Extract<Effect, { kind: 'show' }> => e.kind === 'show';
const isQuery = (e: Effect): e is Extract<Effect, { kind: 'query' }> => e.kind === 'query';
const perms = (octal: string) => [6, 3, 0].map((sh) => { const v = (parseInt(octal, 8) >> sh) & 7; return (v & 4 ? 'r' : '-') + (v & 2 ? 'w' : '-') + (v & 1 ? 'x' : '-'); }).join('');
const notDots = (n: string) => n !== '.' && n !== '..';
const label = (snap: string) => snap.split('\t')[0];

const SYSTEMCTL_VERBS = ['start', 'stop', 'restart', 'reload', 'enable', 'disable', 'status', 'is-active', 'is-enabled', 'is-failed', 'list-units', 'list-unit-files', 'daemon-reload', 'try-restart'];
const DNF_VERBS = ['install', 'remove', 'rm', 'list', 'info', 'search'];
const FIND_WORDS = ['-name', '-iname', '-path', '-type', '-user', '-group', '-perm', '-empty', '-size', '-maxdepth', '-mindepth', '-print', '-delete', '-exec', '-not', '!', '-o', '-or', '-a', '-and', '{}', ';', '+', '(', ')'];

/**
 * Typing feedback: is the token that ends at `line.length` (the player just pressed space or Enter)
 * a good one? A command this challenge uses, an option that command accepts, a path that exists (or,
 * where a new name is fine, a new name in a folder that exists), or a word the command understands:
 * a grep pattern, a chmod mode, a user name, a service or a package.
 */
export function tokenHit(before: Shell, commands: string[], line: string): boolean {
  const toks = roughTokens(line);
  const t = toks[toks.length - 1];
  if (!t || t.end !== line.length) return false;
  // the command this token belongs to: the last one in command position, skipping sudo and its -u user
  let ci = -1;
  for (let i = toks.length - 1; i >= 0; i--) if (toks[i].afterOp) { ci = i; break; }
  if (ci < 0) return false;
  let k = ci;
  while (toks[k] && toks[k].text === 'sudo' && k < toks.length - 1) { k++; if (toks[k].text === '-u') k += 2; }
  if (t === toks[ci] || t === toks[k]) return commands.includes(t.text) || (t.text === 'sudo' && commands.includes('sudo'));
  const cmdTok = toks[k]?.text;
  if (!cmdTok || !commands.includes(cmdTok)) return false;
  const operands = toks.slice(k + 1).filter((x) => !x.redir && !x.text.startsWith('-'));
  const isFirstOperand = operands[0] === t;
  const sh = before;
  if (t.redir) { const parts = resolve(sh.cwd, t.text.replace(/^~(?=\/|$)/, sh.home)); const par = sh.fs.get(parts.slice(0, -1)); return !!sh.fs.get(parts) || (!!par && par.kind === 'dir'); }
  if (cmdTok === 'find' && FIND_WORDS.includes(t.text)) return true;
  if (t.text.startsWith('-') && t.text !== '-') return isValidOption(cmdTok, t.text) || (cmdTok === 'chmod' && /^-[rwxXst]+$/.test(t.text)) || (/^(head|tail)$/.test(cmdTok) && /^-\d+$/.test(t.text));
  if (cmdTok === 'cd' && t.text === '-') return before.oldpwd !== null;
  if (cmdTok === 'grep' && isFirstOperand) return t.text.length > 0;
  if (cmdTok === 'find') { const prev = toks[toks.indexOf(t) - 1]?.text; if (prev && /^-(i?name|path|type|perm|size|maxdepth|mindepth|user|group)$/.test(prev)) return true; }
  if (cmdTok === 'chmod' && isFirstOperand) return /^[0-7]{3,4}$|^([ugoa]*[-+=][rwxXst]*,?)+$/.test(t.text);
  if ((cmdTok === 'chown' || cmdTok === 'chgrp') && isFirstOperand) return t.text.split(/[:.]/).every((x) => x === '' || !!USERS[x] || GROUPS[x] !== undefined);
  if (cmdTok === 'systemctl') return SYSTEMCTL_VERBS.includes(t.text) || sh.sys.services.has(t.text.replace(/\.service$/, '')) || REPO.some((p) => p.services?.includes(t.text.replace(/\.service$/, '')));
  if (cmdTok === 'dnf') return DNF_VERBS.includes(t.text) || REPO.some((p) => p.name === t.text);
  if (cmdTok === 'rpm') return REPO.some((p) => p.name === t.text);
  if (/^(sort|cut|head|tail|uniq|wc)$/.test(cmdTok)) { const prev = toks[toks.indexOf(t) - 1]?.text; if (prev && /^-[kntdfco]$/.test(prev)) return true; }
  const p = t.text.replace(/^~(?=\/|$)/, before.home);
  if (/[*?[]/.test(p)) {
    const words = sh.expand({ segs: [{ text: p, quoted: false, dq: false }] });
    return words.length > 0 && words[0] !== p;
  }
  const parts = resolve(sh.cwd, p);
  if (sh.fs.get(parts)) return true;
  if (['mkdir', 'cp', 'mv', 'touch', 'tee'].includes(cmdTok)) { const par = sh.fs.get(parts.slice(0, -1)); return !!par && par.kind === 'dir'; }
  return false;
}

/** The ✓ line for a solved challenge: the real exit status, since some jobs (systemctl status of a stopped service) succeed with a non-zero one. */
export function exitNote(code: number): string {
  return code === 0 ? '✓ Exit 0. ' : `✓ Exit ${code}, the expected status here. `;
}
