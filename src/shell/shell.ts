// The simulated shell: expands words (tilde, $VARS, globs), runs command lists with `;`, `&&`,
// `||`, and implements ls, cd, pwd, cat, cp, mv, mkdir, rm and rmdir with GNU coreutils / bash
// behaviour and messages. Every command also records structured "effects" (what was listed, which
// files were shown, which directory was printed) so the game can judge by meaning, not by text.

import { Fs, resolve, toPath, basename, isWithin, type FsNode, type DirNode, type FsSpec } from './fs.ts';
import { parse, ParseError, type Word } from './parse.ts';
import { parseOptions, OptError, SPECS } from './options.ts';

export type Effect =
  | { kind: 'list'; path: string; names: string[]; long: boolean }
  | { kind: 'show'; path: string }
  | { kind: 'where'; path: string };

export interface Line { text: string; err: boolean }
export interface RunResult { code: number; lines: Line[]; effects: Effect[]; stdout: string; stderr: string }

export const COMMANDS = ['ls', 'cd', 'pwd', 'cat', 'cp', 'mv', 'mkdir', 'rm', 'rmdir', 'echo', 'clear', 'true', 'false'];
/** Commands that are real but belong to later worlds: a friendly message instead of "command not found". */
const LATER: Record<string, string> = {
  grep: 'World 2', find: 'World 2', head: 'World 2', tail: 'World 2', less: 'World 2', wc: 'World 2', touch: 'World 2',
  chmod: 'World 3', chown: 'World 3', sudo: 'World 3', ps: 'World 4', kill: 'World 4', top: 'World 4',
};

export interface ShellState { fs: Fs; cwd: string; oldpwd: string | null; home: string; user: string }

export class Shell {
  fs: Fs;
  cwd: string;
  oldpwd: string | null;
  home: string;
  user: string;
  cleared = false;
  private out: Line[] = [];
  private effects: Effect[] = [];

  constructor(s: { fs: Fs; cwd: string; oldpwd?: string | null; home?: string; user?: string }) {
    this.fs = s.fs; this.cwd = s.cwd; this.oldpwd = s.oldpwd ?? null; this.home = s.home ?? '/home/op'; this.user = s.user ?? 'op';
  }

  static fromSpec(spec: FsSpec, cwd = '/home/op'): Shell { return new Shell({ fs: Fs.from(spec), cwd }); }

  clone(): Shell { return new Shell({ fs: this.fs.clone(), cwd: this.cwd, oldpwd: this.oldpwd, home: this.home, user: this.user }); }

  /** The prompt path as bash shows it: ~ for home. */
  promptPath(): string {
    if (this.cwd === this.home) return '~';
    if (this.cwd.startsWith(`${this.home}/`)) return `~${this.cwd.slice(this.home.length)}`;
    return this.cwd;
  }

  run(line: string): RunResult {
    this.out = []; this.effects = []; this.cleared = false;
    let code = 0;
    try {
      const parsed = parse(line);
      let prevOp: string | null = null;
      for (const { cmd, op } of parsed.steps) {
        const skip = (prevOp === '&&' && code !== 0) || (prevOp === '||' && code === 0);
        if (!skip) {
          const argv: string[] = [];
          for (const w of cmd.words) argv.push(...this.expand(w));
          code = argv.length ? this.exec(argv) : 0;
        }
        prevOp = op;
      }
    } catch (e) {
      if (e instanceof ParseError) {
        if (e.message.startsWith('UNSUPPORTED:')) {
          const op = e.message.slice(12);
          const what = op === '|' ? 'Pipes (|)' : op === '>' || op === '<' ? 'Redirection (> and <)' : `\`${op}\``;
          this.err(`command-quest: ${what} arrive in a later world. Shell Street runs one command at a time (use ; or && to chain).`);
        } else this.err(`bash: ${e.message}`);
        code = 2;
      } else throw e;
    }
    const stdout = this.out.filter((l) => !l.err).map((l) => l.text).join('\n');
    const stderr = this.out.filter((l) => l.err).map((l) => l.text).join('\n');
    return { code, lines: this.out, effects: this.effects, stdout, stderr };
  }

  // ---------------------------------------------------------------- expansion
  private vars(): Record<string, string> {
    return { HOME: this.home, PWD: this.cwd, OLDPWD: this.oldpwd ?? '', USER: this.user, SHELL: '/bin/bash' };
  }

  private expandVars(s: string): string {
    const v = this.vars();
    return s.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (_m, a, b) => v[a ?? b] ?? '');
  }

  /** Expand one word into zero or more arguments. */
  expand(w: Word): string[] {
    const segs = w.segs.map((s) => ({ ...s, text: s.quoted && !s.dq ? s.text : this.expandVars(s.text) }));
    // tilde: only an unquoted leading ~ followed by / or the end
    const first = segs[0];
    if (first && !first.quoted && (first.text === '~' || first.text.startsWith('~/'))) {
      first.text = this.home + first.text.slice(1); first.quoted = true; // the home path itself is never a glob
    }
    const plain = segs.map((s) => s.text).join('');
    const hasGlob = segs.some((s) => !s.quoted && /[*?[]/.test(s.text));
    if (!hasGlob) {
      // an unquoted word that expanded to nothing disappears (e.g. $UNSET)
      if (plain === '' && segs.every((s) => !s.quoted)) return [];
      return [plain];
    }
    // build a regex per path component; quoted characters are literal
    let pattern = '';
    for (const s of segs) pattern += s.quoted ? s.text.replace(/[*?[\]\\]/g, (c) => `\\${c}`) : s.text;
    const matches = this.glob(pattern);
    return matches.length ? matches : [plain];
  }

  private glob(pattern: string): string[] {
    const absolute = pattern.startsWith('/');
    const comps = pattern.split('/').filter((c, i) => c.length > 0 || i === 0).filter((c) => c.length > 0);
    let results: { shown: string; parts: string[] }[] = [{ shown: absolute ? '/' : '', parts: absolute ? [] : resolve(this.cwd, '.') }];
    for (let ci = 0; ci < comps.length; ci++) {
      const comp = comps[ci];
      const isLast = ci === comps.length - 1;
      const next: { shown: string; parts: string[] }[] = [];
      for (const r of results) {
        const join = (name: string) => (r.shown === '' ? name : r.shown.endsWith('/') ? r.shown + name : `${r.shown}/${name}`);
        if (!/(^|[^\\])[*?[]/.test(comp)) {
          const name = comp.replace(/\\(.)/g, '$1');
          const parts = name === '..' ? r.parts.slice(0, -1) : name === '.' ? r.parts : [...r.parts, name];
          const n = this.fs.get(parts);
          if (n && (isLast || n.kind === 'dir')) next.push({ shown: join(name), parts });
          continue;
        }
        const dir = this.fs.get(r.parts);
        if (!dir || dir.kind !== 'dir') continue;
        const re = globToRegex(comp);
        const dotOk = comp.startsWith('.') || comp.startsWith('\\.');
        for (const name of sortNames([...dir.children.keys()])) {
          if (name.startsWith('.') && !dotOk) continue;
          if (!re.test(name)) continue;
          const child = dir.children.get(name)!;
          if (!isLast && child.kind !== 'dir') continue;
          next.push({ shown: join(name), parts: [...r.parts, name] });
        }
      }
      results = next;
    }
    return results.map((r) => r.shown + (pattern.endsWith('/') ? '/' : ''));
  }

  // ---------------------------------------------------------------- helpers
  private say(text: string) { this.out.push({ text, err: false }); }
  private err(text: string) { this.out.push({ text, err: true }); }
  private abs(p: string): string[] { return resolve(this.cwd, p); }
  private node(p: string): FsNode | undefined { return this.fs.get(this.abs(p)); }
  /** A trailing slash on a file is "Not a directory". */
  private nodeStrict(p: string): { n?: FsNode; notDir?: boolean } {
    const n = this.node(p);
    if (n && n.kind === 'file' && /\/\.?$/.test(p) && p.length > 1) return { notDir: true };
    // a path whose middle part is a file
    if (!n) {
      const parts = this.abs(p);
      for (let i = 1; i < parts.length; i++) { const m = this.fs.get(parts.slice(0, i)); if (m && m.kind === 'file') return { notDir: true }; }
    }
    return { n };
  }
  private parent(parts: string[]): DirNode | undefined {
    const d = this.fs.get(parts.slice(0, -1));
    return d && d.kind === 'dir' ? d : undefined;
  }
  private touch(parts: string[]) { const d = this.parent(parts); if (d) d.mtime = this.fs.tick(); }

  private exec(argv: string[]): number {
    const [cmd, ...args] = argv;
    try {
      switch (cmd) {
        case 'ls': return this.ls(args);
        case 'cd': return this.cd(args);
        case 'pwd': return this.pwd(args);
        case 'cat': return this.cat(args);
        case 'cp': return this.cp(args);
        case 'mv': return this.mv(args);
        case 'mkdir': return this.mkdir(args);
        case 'rm': return this.rm(args);
        case 'rmdir': return this.rmdir(args);
        case 'echo': return this.echo(args);
        case 'clear': this.cleared = true; return 0;
        case 'true': return 0;
        case 'false': return 1;
        case 'exit': this.err('command-quest: no leaving Shell Street mid-adventure. (Your last command\'s exit status is what counts: 0 means success.)'); return 1;
        case 'man': case 'help': this.err(`command-quest: use the man page power-up, or the Practice room, to read about ${args[0] ?? 'a command'}.`); return 1;
        default:
          if (LATER[cmd]) { this.err(`command-quest: ${cmd} is a real command, and it arrives in ${LATER[cmd]}.`); return 127; }
          this.err(`bash: ${cmd}: command not found`); return 127;
      }
    } catch (e) {
      if (e instanceof OptError) {
        if (cmd === 'cd' || cmd === 'pwd') {
          const bad = /-- '(.)'/.exec(e.message)?.[1];
          this.err(`bash: ${cmd}: ${bad ? `-${bad}` : args.find((a) => a.startsWith('-')) ?? ''}: invalid option`);
          this.err(cmd === 'cd' ? 'cd: usage: cd [-L|[-P [-e]] [-@]] [dir]' : 'pwd: usage: pwd [-LP]');
          return 2;
        }
        this.err(e.message);
        this.err(`Try '${cmd} --help' for more information.`);
        return cmd === 'ls' ? 2 : 1;
      }
      throw e;
    }
  }

  // ---------------------------------------------------------------- pwd / cd / echo
  private pwd(args: string[]): number {
    parseOptions('pwd', args, SPECS.pwd);
    this.say(this.cwd); this.effects.push({ kind: 'where', path: this.cwd });
    return 0;
  }

  private cd(args: string[]): number {
    const { operands } = parseOptions('cd', args, SPECS.cd);
    if (operands.length > 1) { this.err('bash: cd: too many arguments'); return 2; } // bash 5.3 exits 2
    let target = operands[0];
    let print = false;
    if (target === undefined) target = this.home;
    else if (target === '-') {
      if (this.oldpwd === null) { this.err('bash: cd: OLDPWD not set'); return 1; }
      target = this.oldpwd; print = true;
    }
    if (target === '') return 0;
    const { n, notDir } = this.nodeStrict(target);
    if (notDir || (n && n.kind !== 'dir')) { this.err(`bash: cd: ${operands[0] ?? target}: Not a directory`); return 1; }
    if (!n) { this.err(`bash: cd: ${operands[0] ?? target}: No such file or directory`); return 1; }
    this.oldpwd = this.cwd;
    this.cwd = toPath(this.abs(target));
    if (print) { this.say(this.cwd); this.effects.push({ kind: 'where', path: this.cwd }); }
    return 0;
  }

  private echo(args: string[]): number {
    let newline = true; let i = 0;
    while (i < args.length && /^-[neE]+$/.test(args[i])) { if (args[i].includes('n')) newline = false; i++; }
    const text = args.slice(i).join(' ');
    if (text || newline) this.say(text);
    return 0;
  }

  // ---------------------------------------------------------------- ls
  private ls(args: string[]): number {
    const { flags, operands } = parseOptions('ls', args, SPECS.ls);
    const long = flags.has('long');
    const all = flags.has('all');
    const almost = flags.has('almost-all') && !all;
    const ops = operands.length ? operands : ['.'];
    let code = 0;
    const files: { name: string; parts: string[]; n: FsNode }[] = [];
    const dirs: { name: string; parts: string[]; n: DirNode }[] = [];
    for (const op of ops) {
      const { n, notDir } = this.nodeStrict(op);
      if (notDir) { this.err(`ls: cannot access '${op}': Not a directory`); code = 2; continue; }
      if (!n) { this.err(`ls: cannot access '${op}': No such file or directory`); code = 2; continue; }
      if (n.kind === 'file' || flags.has('directory')) files.push({ name: op, parts: this.abs(op), n });
      else dirs.push({ name: op, parts: this.abs(op), n });
    }
    const order = <T extends { name: string; n: FsNode }>(xs: T[]): T[] => {
      let s = [...xs].sort((a, b) => compareNames(a.name, b.name));
      if (flags.has('size')) s = s.sort((a, b) => size(b.n) - size(a.n));
      else if (flags.has('time')) s = s.sort((a, b) => b.n.mtime - a.n.mtime);
      if (flags.has('reverse')) s.reverse();
      return s;
    };
    const fmt = (name: string, n: FsNode, links = 1) => {
      const shown = name + (flags.has('classify') && n.kind === 'dir' ? '/' : '');
      if (!long) return shown;
      const sz = size(n);
      const szText = flags.has('human') ? human(sz) : String(sz);
      return `${n.kind === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--'} ${links} ${this.user} ${this.user} ${szText.padStart(5)} ${date(n.mtime)} ${shown}`;
    };
    const emit = (rows: string[]) => {
      if (long || flags.has('one')) rows.forEach((r) => this.say(r));
      else if (rows.length) this.say(rows.join('  '));
    };
    if (files.length) {
      const fs = order(files);
      emit(fs.map((f) => fmt(f.name, f.n, f.n.kind === 'dir' ? dirLinks(f.n) : 1)));
      for (const f of fs) this.effects.push({ kind: 'list', path: toPath(f.parts), names: [basename(toPath(f.parts))], long });
    }
    const recursive = flags.has('recursive') && !flags.has('directory');
    const queue = order(dirs).map((d) => ({ ...d }));
    const multi = files.length + dirs.length > 1 || recursive;
    let first = files.length === 0;
    while (queue.length) {
      const d = queue.shift()!;
      if (multi) { if (!first) this.say(''); this.say(`${d.name}:`); }
      first = false;
      const entries: { name: string; n: FsNode }[] = [];
      if (all) { entries.push({ name: '.', n: d.n }); entries.push({ name: '..', n: this.fs.get(d.parts.slice(0, -1)) ?? d.n }); }
      for (const [name, n] of d.n.children) if (!name.startsWith('.') || all || almost) entries.push({ name, n });
      const sorted = order(entries.filter((e) => e.name !== '.' && e.name !== '..'));
      const rows = [...entries.filter((e) => e.name === '.' || e.name === '..'), ...sorted];
      if (long) this.say(`total ${rows.reduce((t, e) => t + (e.n.kind === 'dir' ? 4 : Math.ceil(size(e.n) / 4096) * 4), 0)}`);
      emit(rows.map((e) => fmt(e.name, e.n, e.n.kind === 'dir' ? dirLinks(e.n) : 1)));
      this.effects.push({ kind: 'list', path: toPath(d.parts), names: rows.map((e) => e.name), long });
      if (recursive) {
        const subs = sorted.filter((e) => e.n.kind === 'dir').map((e) => ({ name: d.name === '/' ? `/${e.name}` : `${d.name.replace(/\/$/, '')}/${e.name}`, parts: [...d.parts, e.name], n: e.n as DirNode }));
        queue.unshift(...subs);
      }
    }
    return code;
  }

  // ---------------------------------------------------------------- cat
  private cat(args: string[]): number {
    const { flags, operands } = parseOptions('cat', args, SPECS.cat);
    if (operands.length === 0) { this.err('command-quest: cat with no file name waits for you to type its input. Give it a file name, like cat notes.txt.'); return 1; }
    let code = 0; let num = 1;
    for (const op of operands) {
      const { n, notDir } = this.nodeStrict(op);
      if (notDir) { this.err(`cat: ${op}: Not a directory`); code = 1; continue; }
      if (!n) { this.err(`cat: ${op}: No such file or directory`); code = 1; continue; }
      if (n.kind === 'dir') { this.err(`cat: ${op}: Is a directory`); code = 1; continue; }
      let lines = n.content.replace(/\n$/, '').split('\n');
      if (n.content === '') lines = [];
      if (flags.has('squeeze-blank')) lines = lines.filter((l, i) => !(l === '' && i > 0 && lines[i - 1] === ''));
      for (const l of lines) {
        let t = l;
        if (flags.has('show-ends')) t += '$';
        if (flags.has('number-nonblank')) { if (l !== '') t = `${String(num++).padStart(6)}\t${t}`; }
        else if (flags.has('number')) t = `${String(num++).padStart(6)}\t${t}`;
        this.say(t);
      }
      this.effects.push({ kind: 'show', path: toPath(this.abs(op)) });
    }
    return code;
  }

  // ---------------------------------------------------------------- mkdir / rmdir
  private mkdir(args: string[]): number {
    const { flags, operands } = parseOptions('mkdir', args, SPECS.mkdir);
    if (!operands.length) { this.err('mkdir: missing operand'); this.err("Try 'mkdir --help' for more information."); return 1; }
    let code = 0;
    for (const op of operands) {
      const parts = this.abs(op);
      if (flags.has('parents')) {
        let d: DirNode = this.fs.root;
        for (let i = 0; i < parts.length; i++) {
          const nx = d.children.get(parts[i]);
          if (!nx) {
            const made: DirNode = { kind: 'dir', children: new Map(), mtime: this.fs.tick() };
            d.children.set(parts[i], made); d.mtime = this.fs.tick();
            if (flags.has('verbose')) this.say(`mkdir: created directory '${shownPrefix(op, parts.length - 1 - i)}'`);
            d = made;
          } else if (nx.kind === 'dir') d = nx;
          else { this.err(`mkdir: cannot create directory '${op}': ${i === parts.length - 1 ? 'File exists' : 'Not a directory'}`); code = 1; break; }
        }
        continue;
      }
      if (this.fs.get(parts)) { this.err(`mkdir: cannot create directory '${op}': File exists`); code = 1; continue; }
      const par = this.fs.get(parts.slice(0, -1));
      if (!par) { this.err(`mkdir: cannot create directory '${op}': No such file or directory`); code = 1; continue; }
      if (par.kind !== 'dir') { this.err(`mkdir: cannot create directory '${op}': Not a directory`); code = 1; continue; }
      par.children.set(parts[parts.length - 1], { kind: 'dir', children: new Map(), mtime: this.fs.tick() }); par.mtime = this.fs.tick();
      if (flags.has('verbose')) this.say(`mkdir: created directory '${op}'`);
    }
    return code;
  }

  private rmdir(args: string[]): number {
    const { flags, operands } = parseOptions('rmdir', args, SPECS.rmdir);
    if (!operands.length) { this.err('rmdir: missing operand'); this.err("Try 'rmdir --help' for more information."); return 1; }
    let code = 0;
    for (const op of operands) {
      const chain = flags.has('parents') ? prefixes(op) : [op];
      for (const p of chain) {
        const { n, notDir } = this.nodeStrict(p);
        if (!n) { this.err(`rmdir: failed to remove '${p}': ${notDir ? 'Not a directory' : 'No such file or directory'}`); code = 1; break; }
        if (n.kind !== 'dir') { this.err(`rmdir: failed to remove '${p}': Not a directory`); code = 1; break; }
        if (n.children.size) { this.err(`rmdir: failed to remove '${p}': Directory not empty`); code = 1; break; }
        const parts = this.abs(p);
        if (parts.length === 0) { this.err(`rmdir: failed to remove '${p}': Device or resource busy`); code = 1; break; }
        if (flags.has('verbose')) this.say(`rmdir: removing directory, '${p}'`);
        this.parent(parts)!.children.delete(parts[parts.length - 1]); this.touch(parts);
      }
    }
    return code;
  }

  // ---------------------------------------------------------------- rm
  private rm(args: string[]): number {
    const { flags, operands } = parseOptions('rm', args, SPECS.rm);
    const force = flags.has('force');
    if (!operands.length) {
      if (force) return 0;
      this.err('rm: missing operand'); this.err("Try 'rm --help' for more information."); return 1;
    }
    let code = 0;
    for (const op of operands) {
      if (/(^|\/)\.\.?\/*$/.test(op)) { this.err(`rm: refusing to remove '.' or '..' directory: skipping '${op}'`); code = 1; continue; }
      const parts = this.abs(op);
      if (parts.length === 0) {
        if (flags.has('recursive')) { this.err(`rm: it is dangerous to operate recursively on '/'`); this.err('rm: use --no-preserve-root to override this failsafe'); }
        else this.err(`rm: cannot remove '/': Is a directory`);
        code = 1; continue;
      }
      const { n, notDir } = this.nodeStrict(op);
      if (!n) { if (!force || notDir) { this.err(`rm: cannot remove '${op}': ${notDir ? 'Not a directory' : 'No such file or directory'}`); code = 1; } continue; }
      if (n.kind === 'dir') {
        if (!flags.has('recursive')) {
          if (flags.has('dir')) {
            if (n.children.size) { this.err(`rm: cannot remove '${op}': Directory not empty`); code = 1; continue; }
          } else { this.err(`rm: cannot remove '${op}': Is a directory`); code = 1; continue; }
        }
        if (flags.has('verbose')) this.verboseRemove(op, n);
      } else if (flags.has('verbose')) this.say(`removed '${op}'`);
      this.parent(parts)!.children.delete(parts[parts.length - 1]); this.touch(parts);
    }
    return code;
  }

  private verboseRemove(shown: string, n: FsNode) {
    if (n.kind === 'dir') {
      for (const [name, ch] of n.children) this.verboseRemove(`${shown.replace(/\/$/, '')}/${name}`, ch);
      this.say(`removed directory '${shown}'`);
    } else this.say(`removed '${shown}'`);
  }

  // ---------------------------------------------------------------- cp / mv
  private cp(args: string[]): number { return this.copyMove('cp', args); }
  private mv(args: string[]): number { return this.copyMove('mv', args); }

  private copyMove(cmd: 'cp' | 'mv', args: string[]): number {
    const { flags, values, operands } = parseOptions(cmd, args, SPECS[cmd]);
    const recursive = flags.has('recursive') || flags.has('archive');
    let sources: string[]; let dest: string;
    if (flags.has('target')) {
      dest = values.target; sources = operands;
      if (!sources.length) { this.err(`${cmd}: missing file operand`); this.err(`Try '${cmd} --help' for more information.`); return 1; }
      const t = this.node(dest);
      if (!t) { this.err(`${cmd}: target directory '${dest}': No such file or directory`); return 1; }
      if (t.kind !== 'dir') { this.err(`${cmd}: target directory '${dest}': Not a directory`); return 1; }
    } else {
      if (operands.length === 0) { this.err(`${cmd}: missing file operand`); this.err(`Try '${cmd} --help' for more information.`); return 1; }
      if (operands.length === 1) { this.err(`${cmd}: missing destination file operand after '${operands[0]}'`); this.err(`Try '${cmd} --help' for more information.`); return 1; }
      dest = operands[operands.length - 1]; sources = operands.slice(0, -1);
    }
    const destNode = this.node(dest);
    const intoDir = flags.has('target') || (destNode?.kind === 'dir');
    if (sources.length > 1 && !intoDir) {
      if (!destNode) this.err(`${cmd}: target '${dest}': No such file or directory`);
      else this.err(`${cmd}: target '${dest}' is not a directory`);
      return 1;
    }
    let code = 0;
    for (const src of sources) {
      const { n: sn, notDir } = this.nodeStrict(src);
      if (!sn) { this.err(`${cmd}: cannot stat '${src}': ${notDir ? 'Not a directory' : 'No such file or directory'}`); code = 1; continue; }
      if (cmd === 'cp' && sn.kind === 'dir' && !recursive) { this.err(`cp: -r not specified; omitting directory '${src}'`); code = 1; continue; }
      const srcParts = this.abs(src);
      if (cmd === 'mv' && srcParts.length === 0) { this.err(`mv: cannot move '/' to '${dest}': Device or resource busy`); code = 1; continue; }
      const tParts = intoDir ? [...this.abs(dest), srcParts[srcParts.length - 1] ?? ''] : this.abs(dest);
      const tShown = intoDir ? `${dest.replace(/\/+$/, '')}/${basename(src)}` : dest;
      const tNode = this.fs.get(tParts);
      if (!intoDir && /\/$/.test(dest) && !tNode) {
        this.err(cmd === 'cp' ? `cp: cannot create ${sn.kind === 'dir' ? 'directory' : 'regular file'} '${dest}': Not a directory` : `mv: cannot move '${src}' to '${dest}': Not a directory`);
        code = 1; continue;
      }
      if (tNode && toPath(tParts) === toPath(srcParts)) { this.err(`${cmd}: '${src}' and '${tShown}' are the same file`); code = 1; continue; }
      if (sn.kind === 'dir' && isWithin(tParts, srcParts)) {
        this.err(cmd === 'cp' ? `cp: cannot copy a directory, '${src}', into itself, '${tShown}'` : `mv: cannot move '${src}' to a subdirectory of itself, '${tShown}'`);
        // GNU cp still copies what was there before it reaches the new copy inside itself
        const tPar = this.parent(tParts);
        if (cmd === 'cp' && tPar && !tNode) tPar.children.set(tParts[tParts.length - 1], stamp(cloneFresh(sn), this.fs));
        code = 1; continue;
      }
      const par = this.parent(tParts);
      if (!par) {
        this.err(cmd === 'cp' ? `cp: cannot create ${sn.kind === 'dir' ? 'directory' : 'regular file'} '${tShown}': No such file or directory` : `mv: cannot move '${src}' to '${tShown}': No such file or directory`);
        code = 1; continue;
      }
      if (tNode) {
        if (flags.has('no-clobber')) continue; // GNU: silently skip existing targets
        if (tNode.kind === 'dir' && sn.kind !== 'dir') { this.err(`${cmd}: cannot overwrite directory '${tShown}' with non-directory`); code = 1; continue; }
        if (tNode.kind !== 'dir' && sn.kind === 'dir') { this.err(`${cmd}: cannot overwrite non-directory '${tShown}' with directory '${src}'`); code = 1; continue; }
        if (tNode.kind === 'dir' && sn.kind === 'dir') {
          if (cmd === 'mv') {
            if (tNode.children.size) { this.err(`mv: cannot move '${src}' to '${tShown}': Directory not empty`); code = 1; continue; }
          } else {
            // cp -r into an existing directory merges
            this.merge(tNode, sn as DirNode);
            if (flags.has('verbose')) this.say(`'${src}' -> '${tShown}'`);
            continue;
          }
        }
      }
      const name = tParts[tParts.length - 1];
      if (cmd === 'cp') {
        par.children.set(name, stamp(cloneFresh(sn), this.fs));
        if (flags.has('verbose')) this.verboseCopy(src, tShown, sn);
      } else {
        this.parent(srcParts)!.children.delete(srcParts[srcParts.length - 1]); this.touch(srcParts);
        par.children.set(name, sn);
        // moving the directory you are in carries your working directory along
        const cwdParts = resolve(this.cwd, '.');
        if (sn.kind === 'dir' && isWithin(cwdParts, srcParts)) this.cwd = toPath([...tParts, ...cwdParts.slice(srcParts.length)]);
        if (flags.has('verbose')) this.say(`renamed '${src}' -> '${tShown}'`);
      }
      par.mtime = this.fs.tick();
    }
    return code;
  }

  private merge(into: DirNode, from: DirNode) {
    for (const [name, n] of from.children) {
      const ex = into.children.get(name);
      if (ex && ex.kind === 'dir' && n.kind === 'dir') this.merge(ex, n);
      else if (!ex || ex.kind === n.kind) into.children.set(name, stamp(cloneFresh(n), this.fs));
    }
  }

  private verboseCopy(src: string, dst: string, n: FsNode) {
    this.say(`'${src}' -> '${dst}'`);
    if (n.kind === 'dir') for (const [name, ch] of n.children) this.verboseCopy(`${src.replace(/\/$/, '')}/${name}`, `${dst}/${name}`, ch);
  }
}

// ------------------------------------------------------------------ helpers
function cloneFresh(n: FsNode): FsNode {
  if (n.kind === 'file') return { ...n };
  return { kind: 'dir', mtime: n.mtime, children: new Map([...n.children].map(([k, v]) => [k, cloneFresh(v)])) };
}
function stamp(n: FsNode, fs: Fs): FsNode {
  n.mtime = fs.tick();
  if (n.kind === 'dir') for (const c of n.children.values()) stamp(c, fs);
  return n;
}
const size = (n: FsNode) => (n.kind === 'dir' ? 4096 : new TextEncoder().encode(n.content).length);
const dirLinks = (n: FsNode) => (n.kind === 'dir' ? 2 + [...n.children.values()].filter((c) => c.kind === 'dir').length : 1);
function human(b: number): string {
  if (b < 1024) return String(b);
  const u = ['K', 'M', 'G']; let v = b / 1024, i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return v < 10 ? `${Math.ceil(v * 10) / 10}${u[i]}` : `${Math.ceil(v)}${u[i]}`;
}
const MONTH = 'Dec';
function date(mtime: number): string {
  const mins = 16 * 60 + 20 + (mtime % 600);
  return `${MONTH} 15 ${String(Math.floor(mins / 60) % 24).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}
/** Name order close to `ls` in an English UTF-8 locale: ignore leading dots and case. */
export function compareNames(a: string, b: string): number {
  const ka = a.replace(/^\.+/, '').toLowerCase(), kb = b.replace(/^\.+/, '').toLowerCase();
  if (ka !== kb) return ka < kb ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}
export const sortNames = (xs: string[]) => [...xs].sort(compareNames);
function globToRegex(g: string): RegExp {
  let re = '^';
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '\\' && i + 1 < g.length) { re += g[i + 1].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); i++; }
    else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else if (c === '[') {
      const j = g.indexOf(']', i + 2);
      if (j < 0) { re += '\\['; continue; }
      let body = g.slice(i + 1, j); if (body.startsWith('!')) body = `^${body.slice(1)}`;
      re += `[${body.replace(/\\/g, '\\\\')}]`; i = j;
    } else re += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }
  return new RegExp(`${re}$`);
}
function prefixes(p: string): string[] {
  const out: string[] = []; let cur = p.replace(/\/+$/, '');
  while (cur && cur !== '.' && cur !== '/') { out.push(cur); const i = cur.lastIndexOf('/'); if (i <= 0) break; cur = cur.slice(0, i); }
  return out;
}
function shownPrefix(op: string, dropLast: number): string {
  const parts = op.replace(/\/+$/, '').split('/');
  return parts.slice(0, parts.length - dropLast).join('/') || '/';
}
