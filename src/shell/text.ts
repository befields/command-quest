// World 2's text tools, with GNU behaviour: grep, head, tail, sort, uniq, wc, cut and tee. They read
// files or standard input (a pipe or a < redirection) and print lines.
import type { Shell, CmdFn } from './shell.ts';
import { parseOptions, SPECS } from './options.ts';
import { resolve, toPath, UMASK, type FsNode, type FileNode } from './fs.ts';

const lines = (s: string) => (s === '' ? [] : s.replace(/\n$/, '').split('\n'));
const noInput = (sh: Shell, cmd: string) => {
  sh.err(`command-quest: ${cmd} with no file name waits for you to type its input. Give it a file name, or pipe text into it with |.`);
  return 1;
};

// ------------------------------------------------------------------ regular expressions
const CLASSES: Record<string, string> = {
  digit: '0-9', alpha: 'A-Za-z', alnum: '0-9A-Za-z', upper: 'A-Z', lower: 'a-z', space: ' \\t\\n\\r\\f\\v', blank: ' \\t',
  punct: '!-\\/:-@\\[-`{-~', xdigit: '0-9A-Fa-f',
};
function bracket(p: string, i: number): { re: string; next: number } | null {
  let j = i + 1, body = '';
  if (p[j] === '^') { body += '^'; j++; }
  if (p[j] === ']') { body += '\\]'; j++; }
  while (j < p.length && p[j] !== ']') {
    if (p.startsWith('[:', j)) {
      const k = p.indexOf(':]', j + 2);
      if (k > 0) { body += CLASSES[p.slice(j + 2, k)] ?? ''; j = k + 2; continue; }
    }
    body += p[j] === '\\' ? '\\\\' : p[j];
    j++;
  }
  if (j >= p.length) return null;
  return { re: `[${body}]`, next: j + 1 };
}
const esc = (c: string) => c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

/** Turn a grep pattern (basic, extended or fixed) into a JavaScript regular expression. */
export function grepRegex(pat: string, kind: 'basic' | 'extended' | 'fixed', o: { icase?: boolean; word?: boolean; line?: boolean } = {}): RegExp {
  let re = '';
  if (kind === 'fixed') re = esc(pat);
  else {
    for (let i = 0; i < pat.length; i++) {
      const c = pat[i];
      if (c === '\\' && i + 1 < pat.length) {
        const n = pat[++i];
        if (n === '<' || n === '>') re += '\\b';
        else if ('wWsSbB'.includes(n)) re += `\\${n}`;
        else if (/[1-9]/.test(n)) re += `\\${n}`;
        else if (kind === 'basic' && '+?|(){}'.includes(n)) re += n;
        else re += esc(n);
        continue;
      }
      if (c === '[') { const b = bracket(pat, i); if (b) { re += b.re; i = b.next - 1; continue; } re += '\\['; continue; }
      if (kind === 'basic' && '+?|(){}'.includes(c)) { re += esc(c); continue; }
      if (c === '*' && (i === 0 || (i === 1 && pat[0] === '^'))) { re += '\\*'; continue; }
      if (c === '/') { re += '\\/'; continue; }
      re += c;
    }
  }
  if (o.word) re = `(?<![A-Za-z0-9_])(?:${re})(?![A-Za-z0-9_])`;
  if (o.line) re = `^(?:${re})$`;
  return new RegExp(re, o.icase ? 'i' : '');
}

// ------------------------------------------------------------------ grep
const grep: CmdFn = (sh, args) => {
  const { flags, all, operands } = parseOptions('grep', args, SPECS.grep);
  let pattern: string;
  if (flags.has('regexp')) pattern = all.regexp.join('\n');
  else {
    if (!operands.length) { sh.err('Usage: grep [OPTION]... PATTERNS [FILE]...'); sh.err("Try 'grep --help' for more information."); return 2; }
    pattern = operands.shift()!;
  }
  const kind = flags.has('fixed') ? 'fixed' : flags.has('extended') ? 'extended' : 'basic';
  let re: RegExp;
  try {
    // several patterns (-e a -e b, or one per line) match a line if any of them does
    const res = pattern.split('\n').map((p) => grepRegex(p, kind, { icase: flags.has('icase'), word: flags.has('word'), line: flags.has('line') }));
    re = res.length === 1 ? res[0] : new RegExp(res.map((r) => `(?:${r.source})`).join('|'), flags.has('icase') ? 'i' : '');
  } catch { sh.err('grep: Unmatched ( or \\('); return 2; }
  const recursive = flags.has('recursive');
  const quiet = flags.has('quiet');
  const silent = flags.has('no-messages');
  let files = operands;
  let implicitDot = false;
  if (!files.length) {
    if (recursive) { files = ['.']; implicitDot = true; } else if (sh.stdin === null) return noInput(sh, 'grep') + 1; else files = ['-'];
  }
  const outFile: boolean | 'dirs' = flags.has('with-filename') ? true : flags.has('no-filename') ? false : files.length > 1 ? true : recursive ? 'dirs' : false;
  let selected = false, error = false;
  const report = (m: string) => { error = true; if (!silent) sh.err(`grep: ${m}`); };

  const searchText = (name: string, text: string, showName: boolean): boolean => {
    let count = 0, any = false;
    const ls = lines(text);
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      re.lastIndex = 0;
      const hit = re.test(l) !== flags.has('invert');
      if (!hit) continue;
      any = true; count++;
      if (quiet || flags.has('count') || flags.has('files-with') || flags.has('files-without')) continue;
      const pre = `${showName ? `${name}:` : ''}${flags.has('number') ? `${i + 1}:` : ''}`;
      if (flags.has('only') && !flags.has('invert')) {
        const g = new RegExp(re.source, re.flags + 'g');
        for (const m of l.matchAll(g)) if (m[0] !== '') sh.say(`${pre}${m[0]}`);
      } else sh.say(`${pre}${l}`);
    }
    if (!quiet) {
      if (flags.has('count')) sh.say(`${showName ? `${name}:` : ''}${count}`);
      if (flags.has('files-with') && any) sh.say(name);
      if (flags.has('files-without') && !any) sh.say(name);
    }
    return any;
  };

  // --include / --exclude match a file's base name, --exclude-dir a folder's, with shell globs
  const globRe = (g: string) => new RegExp(`^${g.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.').replace(/\[!/g, '[^')}$`);
  const inc = (all.include ?? []).map(globRe), exc = (all.exclude ?? []).map(globRe), excDir = (all['exclude-dir'] ?? []).map(globRe);
  const base = (p: string) => p.replace(/\/+$/, '').split('/').pop() ?? p;
  const walk = (shown: string, parts: string[], n: FsNode, viaDir: boolean) => {
    const showName = outFile === true || (outFile === 'dirs' && viaDir);
    if (n.kind === 'file' && ((inc.length && !inc.some((r) => r.test(base(shown)))) || exc.some((r) => r.test(base(shown))))) return;
    if (n.kind === 'dir' && viaDir && excDir.some((r) => r.test(base(shown)))) return;
    if (n.kind === 'dir') {
      if (!recursive) { report(`${shown}: Is a directory`); return; }
      if (!sh.can(n, 'r') || !sh.can(n, 'x')) { report(`${shown}: Permission denied`); return; }
      for (const name of [...n.children.keys()].sort()) {
        const child = n.children.get(name)!;
        const next = implicitDot && shown === '.' ? name : `${shown.replace(/\/+$/, '')}/${name}`;
        walk(next, [...parts, name], child, true);
      }
      return;
    }
    if (!sh.can(n, 'r')) { report(`${shown}: Permission denied`); return; }
    if (searchText(shown, n.content, showName)) selected = true;
  };

  for (const f of files) {
    if (f === '-') { if (searchText('(standard input)', sh.stdin ?? '', outFile === true)) selected = true; continue; }
    const { n, notDir } = sh.nodeStrict(f);
    if (notDir) { report(`${f}: Not a directory`); continue; }
    if (!n) { report(`${f}: No such file or directory`); continue; }
    walk(f, sh.abs(f), n, false);
    if (quiet && selected) return 0;
  }
  if (quiet && selected) return 0;
  return error ? 2 : selected ? 0 : 1;
};

// ------------------------------------------------------------------ head and tail
function countArg(args: string[]): string[] {
  // -5 is short for -n 5 (head and tail), unless it is the value of -n or -c
  return args.map((a, i) => (/^-\d+$/.test(a) && !/^-[nc]$|^--(lines|bytes)$/.test(args[i - 1] ?? '') ? `-n${a.slice(1)}` : a));
}
function headTail(cmd: 'head' | 'tail'): CmdFn {
  return (sh, rawArgs) => {
    const { flags, values, operands } = parseOptions(cmd, countArg(rawArgs), SPECS[cmd]);
    let spec = flags.has('lines') ? values.lines : '10';
    const bytes = flags.has('bytes');
    if (bytes) spec = values.bytes;
    const m = /^([+-]?)(\d+)$/.exec(spec);
    if (!m) { sh.err(`${cmd}: invalid number of ${bytes ? 'bytes' : 'lines'}: '${spec}'`); return 1; }
    const n = Number(m[2]), sign = m[1];
    const files = operands.length ? operands : ['-'];
    if (!operands.length && sh.stdin === null) return noInput(sh, cmd);
    const headers = flags.has('verbose') || (files.length > 1 && !flags.has('quiet'));
    let code = 0, first = true;
    for (const f of files) {
      const text = sh.readFile(cmd, f, (op, why) => (why === 'Is a directory' ? `${cmd}: error reading '${op}': Is a directory` : `${cmd}: cannot open '${op}' for reading: ${why}`));
      if (text === null) { code = 1; continue; }
      if (headers) { if (!first) sh.say(''); sh.say(`==> ${f === '-' ? 'standard input' : f} <==`); }
      first = false;
      if (bytes) {
        const enc = new TextEncoder().encode(text);
        const slice = cmd === 'head' ? (sign === '-' ? enc.slice(0, Math.max(0, enc.length - n)) : enc.slice(0, n)) : (sign === '+' ? enc.slice(Math.max(0, n - 1)) : enc.slice(Math.max(0, enc.length - n)));
        for (const l of lines(new TextDecoder().decode(slice))) sh.say(l);
        continue;
      }
      const ls = lines(text);
      let pick: string[];
      if (cmd === 'head') pick = sign === '-' ? ls.slice(0, Math.max(0, ls.length - n)) : ls.slice(0, n);
      else pick = sign === '+' ? ls.slice(Math.max(0, n - 1)) : n === 0 ? [] : ls.slice(-n);
      for (const l of pick) sh.say(l);
      if (f !== '-') sh.effects.push({ kind: 'show', path: toPath(sh.abs(f)) });
    }
    if (cmd === 'tail' && flags.has('follow')) sh.err('command-quest: tail -f keeps watching for new lines until you press Ctrl+C. Command Quest shows the last lines and stops.');
    return code;
  };
}

// ------------------------------------------------------------------ sort
interface Key { start: number; end: number | null; n: boolean; r: boolean; f: boolean; b: boolean }
function parseKey(s: string): Key | null {
  const m = /^(\d+)(?:\.\d+)?([bnrf]*)(?:,(\d+)(?:\.\d+)?([bnrf]*))?$/.exec(s);
  if (!m || Number(m[1]) < 1) return null;
  const o = (m[2] ?? '') + (m[4] ?? '');
  return { start: Number(m[1]), end: m[3] ? Number(m[3]) : null, n: o.includes('n'), r: o.includes('r'), f: o.includes('f'), b: o.includes('b') };
}
function fields(line: string, sep: string | null): { text: string; start: number }[] {
  if (sep !== null) { let pos = 0; return line.split(sep).map((t) => { const f = { text: t, start: pos }; pos += t.length + sep.length; return f; }); }
  const out: { text: string; start: number }[] = [];
  const re = /[ \t]*[^ \t]+/g; let m: RegExpExecArray | null;
  while ((m = re.exec(line))) out.push({ text: m[0], start: m.index });
  return out;
}
function keyText(line: string, k: Key, sep: string | null): string {
  const fs = fields(line, sep);
  const a = fs[k.start - 1];
  if (!a) return '';
  if (k.end === null) return line.slice(a.start);
  const e = fs[Math.min(k.end, fs.length) - 1];
  return line.slice(a.start, e.start + e.text.length);
}
const num = (s: string) => { const m = /^\s*(-?\d*\.?\d+)/.exec(s); return m ? Number(m[1]) : 0; };
const cmpStr = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const sort: CmdFn = (sh, args) => {
  const { flags, values, operands } = parseOptions('sort', args, SPECS.sort);
  const sep = flags.has('sep') ? values.sep : null;
  if (sep !== null && sep.length !== 1) { sh.err(`sort: multi-character tab '${sep}'`); return 2; }
  const keys: Key[] = [];
  if (flags.has('key')) { const k = parseKey(values.key); if (!k) { sh.err(`sort: invalid number at field start: invalid count at start of '${values.key}'`); return 2; } keys.push(k); }
  const g: Key = { start: 1, end: null, n: flags.has('numeric'), r: flags.has('reverse'), f: flags.has('icase'), b: flags.has('blanks') };
  const files = operands.length ? operands : ['-'];
  if (!operands.length && sh.stdin === null) return noInput(sh, 'sort');
  const all: string[] = [];
  for (const f of files) {
    const t = sh.readFile('sort', f, (op, why) => (why === 'Is a directory' ? `sort: read failed: ${op}: Is a directory` : `sort: cannot read: ${op}: ${why}`));
    if (t === null) return 2;
    all.push(...lines(t));
  }
  // a key with ordering options of its own ignores the global ones (as in GNU sort)
  const eff = (k: Key): Key => (k.n || k.r || k.f || k.b ? k : { ...k, n: g.n, r: g.r, f: g.f, b: g.b });
  const cmpKey = (a: string, b: string, k: Key, whole: boolean): number => {
    const e = whole ? g : eff(k);
    let x = whole ? a : keyText(a, k, sep), y = whole ? b : keyText(b, k, sep);
    if (e.b) { x = x.replace(/^[ \t]+/, ''); y = y.replace(/^[ \t]+/, ''); }
    let c = e.n ? num(x) - num(y) : e.f ? cmpStr(x.toUpperCase(), y.toUpperCase()) : cmpStr(x, y);
    if (e.r) c = -c;
    return Math.sign(c);
  };
  const compare = (a: string, b: string): number => {
    if (keys.length) { for (const k of keys) { const c = cmpKey(a, b, k, false); if (c) return c; } }
    else { const c = cmpKey(a, b, g, true); if (c) return c; }
    return 0;
  };
  const sorted = all.map((l, i) => ({ l, i })).sort((p, q) => {
    const c = compare(p.l, q.l);
    if (c || flags.has('unique')) return c || p.i - q.i;
    const last = cmpStr(p.l, q.l);
    return (g.r ? -last : last) || p.i - q.i;
  }).map((x) => x.l);
  const out = flags.has('unique') ? sorted.filter((l, i) => i === 0 || compare(sorted[i - 1], l) !== 0) : sorted;
  if (flags.has('output')) return writeTo(sh, 'sort', values.output, out, false) ? 0 : 2;
  for (const l of out) sh.say(l);
  return 0;
};

/** Write lines to a file as whoever runs the command (sort -o, tee). */
function writeTo(sh: Shell, cmd: string, name: string, out: string[], append: boolean): boolean {
  const parts = resolve(sh.cwd, name);
  if (toPath(parts) === '/dev/null') return true;
  const n = sh.fs.get(parts);
  const text = out.map((l) => `${l}\n`).join('');
  if (n && n.kind === 'dir') { sh.err(`${cmd}: ${name}: Is a directory`); return false; }
  if (n) {
    if (!sh.can(n, 'w')) { sh.err(`${cmd}: ${name}: Permission denied`); return false; }
    n.content = append ? n.content + text : text; n.mtime = sh.fs.tick(); return true;
  }
  const par = sh.fs.get(parts.slice(0, -1));
  if (!par || par.kind !== 'dir') { sh.err(`${cmd}: ${name}: No such file or directory`); return false; }
  if (!sh.can(par, 'w')) { sh.err(`${cmd}: ${name}: Permission denied`); return false; }
  const made: FileNode = { kind: 'file', content: text, ...sh.newMeta(false), mode: 0o666 & ~UMASK };
  par.children.set(parts[parts.length - 1], made); par.mtime = sh.fs.tick();
  return true;
}

// ------------------------------------------------------------------ uniq
const uniq: CmdFn = (sh, args) => {
  const { flags, operands } = parseOptions('uniq', args, SPECS.uniq);
  if (operands.length > 1) { sh.err(`command-quest: uniq's second name is an output file; use > instead.`); return 1; }
  if (!operands.length && sh.stdin === null) return noInput(sh, 'uniq');
  const t = sh.readFile('uniq', operands[0] ?? '-');
  if (t === null) return 1;
  const same = (a: string, b: string) => (flags.has('icase') ? a.toLowerCase() === b.toLowerCase() : a === b);
  const groups: { l: string; n: number }[] = [];
  for (const l of lines(t)) { const last = groups[groups.length - 1]; if (last && same(last.l, l)) last.n++; else groups.push({ l, n: 1 }); }
  for (const g of groups) {
    if (flags.has('repeated') && g.n < 2) continue;
    if (flags.has('unique') && g.n > 1) continue;
    sh.say(flags.has('count') ? `${String(g.n).padStart(7)} ${g.l}` : g.l);
  }
  return 0;
};

// ------------------------------------------------------------------ wc
const wc: CmdFn = (sh, args) => {
  const { flags, operands } = parseOptions('wc', args, SPECS.wc);
  let want = (['lines', 'words', 'chars', 'bytes', 'max'] as const).filter((k) => flags.has(k));
  if (!want.length) want = ['lines', 'words', 'bytes'];
  const files = operands.length ? operands : ['-'];
  if (!operands.length && sh.stdin === null) return noInput(sh, 'wc');
  const rows: { counts: number[]; name: string | null }[] = [];
  let code = 0, regularTotal = 0, nonRegular = false;
  for (const f of files) {
    const t = sh.readFile('wc', f);
    if (t === null) { code = 1; continue; }
    const enc = new TextEncoder().encode(t);
    const c: Record<string, number> = {
      lines: (t.match(/\n/g) ?? []).length, words: (t.match(/\S+/g) ?? []).length, bytes: enc.length, chars: [...t].length,
      max: Math.max(0, ...lines(t).map((l) => l.length)),
    };
    rows.push({ counts: want.map((k) => c[k]), name: f === '-' ? null : f });
    if (f === '-' && !sh.stdinFromFile) nonRegular = true; else regularTotal += enc.length;
  }
  let width = 1;
  if (!(files.length === 1 && want.length === 1)) {
    for (let t = regularTotal; t >= 10; t = Math.floor(t / 10)) width++;
    if (nonRegular) width = Math.max(width, 7);
  }
  if (rows.length > 1 || files.length > 1) rows.push({ counts: want.map((_, i) => rows.reduce((s, r) => s + r.counts[i], 0)), name: 'total' });
  for (const r of rows) sh.say(r.counts.map((n) => String(n).padStart(width)).join(' ') + (r.name !== null ? ` ${r.name}` : ''));
  return code;
};

// ------------------------------------------------------------------ cut
function parseList(s: string): ((i: number) => boolean) | null {
  const parts = s.split(',');
  const ranges: [number, number][] = [];
  for (const p of parts) {
    const m = /^(\d*)(-?)(\d*)$/.exec(p);
    if (!m || (!m[1] && !m[3])) return null;
    const a = m[1] ? Number(m[1]) : 1, b = m[2] ? (m[3] ? Number(m[3]) : Infinity) : a;
    if (a < 1) return null;
    ranges.push([a, b]);
  }
  return (i) => ranges.some(([a, b]) => i >= a && i <= b);
}
const cut: CmdFn = (sh, args) => {
  const { flags, values, operands } = parseOptions('cut', args, SPECS.cut);
  const mode = flags.has('fields') ? 'f' : flags.has('chars') ? 'c' : flags.has('bytes') ? 'c' : null;
  if (!mode) { sh.err('cut: you must specify a list of bytes, characters, or fields'); sh.err("Try 'cut --help' for more information."); return 1; }
  const list = parseList(mode === 'f' ? values.fields : flags.has('chars') ? values.chars : values.bytes);
  if (!list) { sh.err('cut: invalid field range'); sh.err("Try 'cut --help' for more information."); return 1; }
  const d = flags.has('delim') ? values.delim : '\t';
  if (d.length !== 1) { sh.err('cut: the delimiter must be a single character'); sh.err("Try 'cut --help' for more information."); return 1; }
  const files = operands.length ? operands : ['-'];
  if (!operands.length && sh.stdin === null) return noInput(sh, 'cut');
  let code = 0;
  for (const f of files) {
    const t = sh.readFile('cut', f);
    if (t === null) { code = 1; continue; }
    for (const l of lines(t)) {
      if (mode === 'c') { sh.say([...l].filter((_, i) => list(i + 1)).join('')); continue; }
      if (!l.includes(d)) { if (!flags.has('only-delimited')) sh.say(l); continue; }
      sh.say(l.split(d).filter((_, i) => list(i + 1)).join(d));
    }
  }
  return code;
};

// ------------------------------------------------------------------ tee
const tee: CmdFn = (sh, args) => {
  const { flags, operands } = parseOptions('tee', args, SPECS.tee);
  const ls = lines(sh.stdin ?? '');
  if (sh.stdin === null) return noInput(sh, 'tee');
  let code = 0;
  for (const f of operands) if (!writeTo(sh, 'tee', f, ls, flags.has('append'))) code = 1;
  for (const l of ls) sh.say(l);
  return code;
};

export const TEXT_COMMANDS: Record<string, CmdFn> = { grep, egrep: (sh, a) => { sh.err('egrep: warning: egrep is obsolescent; using grep -E'); return grep(sh, ['-E', ...a]); }, fgrep: (sh, a) => { sh.err('fgrep: warning: fgrep is obsolescent; using grep -F'); return grep(sh, ['-F', ...a]); }, head: headTail('head'), tail: headTail('tail'), sort, uniq, wc, cut, tee };
