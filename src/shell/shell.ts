// The simulated shell: expands words (tilde, $VARS, globs), runs command lists with `;`, `&&`,
// `||`, pipelines with `|`, redirections (`<`, `>`, `>>`, `2>`, `2>&1`, `&>`), and the commands of
// all five worlds with GNU coreutils / bash behaviour and messages. Users, groups and permission
// bits are checked; `sudo` runs one command as root. Every command also records structured
// "effects" (what was listed, which files were shown, which directory was printed, which service or
// package was looked at) so the game can judge by meaning, not by text.

import { Fs, resolve, toPath, basename, isWithin, modeString, size, UMASK, type FsNode, type DirNode, type FileNode, type FsSpec } from './fs.ts';
import { parse, ParseError, wordText, type Word, type Simple, type Pipeline } from './parse.ts';
import { parseOptions, OptError, SPECS } from './options.ts';
import { TEXT_COMMANDS } from './text.ts';
import { PERM_COMMANDS } from './perm.ts';
import { FIND_COMMANDS } from './find.ts';
import { System, SYSTEM_COMMANDS, type SystemSpec } from './system.ts';
import { USERS } from './users.ts';
export { USERS, GROUPS, type User } from './users.ts';

export type Effect =
  | { kind: 'list'; path: string; names: string[]; long: boolean }
  | { kind: 'show'; path: string }
  | { kind: 'where'; path: string }
  | { kind: 'query'; what: 'service' | 'package'; name: string };

export interface Line { text: string; err: boolean }
export interface RunResult { code: number; lines: Line[]; effects: Effect[]; stdout: string; stderr: string }

/** A command implemented in a module: returns its exit status. */
export type CmdFn = (sh: Shell, args: string[]) => number;

const MODULES: Record<string, CmdFn> = { ...TEXT_COMMANDS, ...PERM_COMMANDS, ...FIND_COMMANDS, ...SYSTEM_COMMANDS };

export const COMMANDS = ['ls', 'cd', 'pwd', 'cat', 'cp', 'mv', 'mkdir', 'rm', 'rmdir', 'echo', 'clear', 'true', 'false', ...Object.keys(MODULES)];
/** Real commands Command Quest does not simulate: a friendly message instead of "command not found". */
const NOT_HERE = ['less', 'more', 'vi', 'vim', 'nano', 'emacs', 'top', 'htop', 'ps', 'kill', 'killall', 'ssh', 'scp', 'curl', 'wget', 'git', 'tar', 'zip', 'unzip', 'gzip', 'ping', 'ip', 'awk', 'sed', 'tr', 'xargs', 'su', 'passwd', 'useradd', 'journalctl', 'yum', 'apt', 'apt-get', 'reboot', 'shutdown', 'ln', 'file', 'stat', 'du', 'df', 'diff', 'printf', 'history', 'alias', 'export', 'source', 'which', 'type', 'env'];
/** Bash builtins: sudo can't run these (there is no program by that name). */
const BUILTINS = ['cd', 'export', 'source', 'alias', 'history', 'type'];

type Target = { kind: 'term' } | { kind: 'pipe' } | { kind: 'null' } | { kind: 'file'; node: FileNode };

export class Shell {
  fs: Fs;
  cwd: string;
  oldpwd: string | null;
  home: string;
  /** the login user */
  user: string;
  /** who the current command runs as (root inside sudo) */
  euser: string;
  sys: System;
  cleared = false;
  /** standard input of the command that is running (null: a terminal, nothing piped in) */
  stdin: string | null = null;
  /** did standard input come from a file (< name)? wc pads its counts differently for a pipe */
  stdinFromFile = false;
  /** is standard output the terminal? (ls prints one name per line when it is not) */
  tty = true;
  out: Line[] = [];
  effects: Effect[] = [];
  private depth = 0;

  constructor(s: { fs: Fs; cwd: string; oldpwd?: string | null; home?: string; user?: string; sys?: System }) {
    this.fs = s.fs; this.cwd = s.cwd; this.oldpwd = s.oldpwd ?? null; this.home = s.home ?? '/home/op'; this.user = s.user ?? 'op'; this.euser = this.user;
    this.sys = s.sys ?? new System();
  }

  static fromSpec(spec: FsSpec, cwd = '/home/op', sys?: SystemSpec): Shell { return new Shell({ fs: Fs.from(spec), cwd, sys: System.from(sys) }); }

  clone(): Shell { const c = new Shell({ fs: this.fs.clone(), cwd: this.cwd, oldpwd: this.oldpwd, home: this.home, user: this.user, sys: this.sys.clone() }); c.lastCode = this.lastCode; return c; }

  /** Everything the judge compares: files (with owners and modes), services and packages. */
  snapshot(): string[] { return [...this.fs.snapshot(), ...this.sys.snapshot()]; }

  /** The prompt path as bash shows it: ~ for home. */
  /** exit status of the last command, for $? */
  lastCode = 0;

  /** the machine's name for the prompt, from /etc/hostname */
  hostname(): string {
    const n = this.fs.get(['etc', 'hostname']);
    return n && n.kind === 'file' ? n.content.trim() || 'localhost' : 'localhost';
  }

  promptPath(): string {
    if (this.cwd === this.home) return '~';
    if (this.cwd.startsWith(`${this.home}/`)) return `~${this.cwd.slice(this.home.length)}`;
    return this.cwd;
  }

  run(line: string): RunResult {
    this.out = []; this.effects = []; this.cleared = false; this.euser = this.user;
    let code = 0;
    try {
      const parsed = parse(line);
      let prevOp: string | null = null;
      for (const { cmd, op } of parsed.steps) {
        const skip = (prevOp === '&&' && code !== 0) || (prevOp === '||' && code === 0);
        if (!skip) { code = this.runPipeline(cmd); this.lastCode = code; }
        prevOp = op;
      }
    } catch (e) {
      if (e instanceof ParseError) {
        if (e.message.startsWith('UNSUPPORTED:')) {
          const op = e.message.slice(12);
          const what = op === '&' ? 'Background jobs (&)' : op === '`' || op === '$(' ? 'Command substitution' : 'Subshells ( )';
          this.err(`command-quest: ${what} aren't part of Command Quest. Use ;, && or | to chain commands.`);
        } else this.err(`bash: ${e.message}`);
        code = 2;
      } else throw e;
    }
    const stdout = this.out.filter((l) => !l.err).map((l) => l.text).join('\n');
    const stderr = this.out.filter((l) => l.err).map((l) => l.text).join('\n');
    return { code, lines: this.out, effects: this.effects, stdout, stderr };
  }

  private runPipeline(p: Pipeline): number {
    let input: string | null = null, code = 0;
    p.cmds.forEach((s, k) => {
      const r = this.runSimple(s, input, k === p.cmds.length - 1);
      input = r.piped; code = r.code;
    });
    return code;
  }

  /** Run one simple command with its redirections. `piped` is what it wrote into the pipe. */
  private runSimple(s: Simple, stdin: string | null, last: boolean): { code: number; piped: string } {
    const argv: string[] = [];
    for (const w of s.words) argv.push(...this.expand(w));
    let outT: Target = last ? { kind: 'term' } : { kind: 'pipe' };
    let errT: Target = { kind: 'term' };
    let input = stdin, fromFile = false;
    for (const r of s.redirs) {
      if (r.op === '>&1') { errT = outT; continue; }
      const ws = this.expand(r.target!);
      const shown = wordText(r.target!);
      if (ws.length !== 1) { this.err(`bash: ${shown}: ambiguous redirect`); return { code: 1, piped: '' }; }
      const name = ws[0];
      const parts = this.abs(name);
      const isNull = toPath(parts) === '/dev/null';
      if (r.op === '<') {
        if (isNull) { input = ''; continue; }
        const n = this.fs.get(parts);
        if (!n) { this.err(`bash: ${name}: No such file or directory`); return { code: 1, piped: '' }; }
        if (n.kind === 'dir') { this.err(`bash: ${name}: Is a directory`); return { code: 1, piped: '' }; }
        if (!this.can(n, 'r', this.user)) { this.err(`bash: ${name}: Permission denied`); return { code: 1, piped: '' }; }
        input = n.content; fromFile = true; continue;
      }
      let t: Target;
      if (isNull) t = { kind: 'null' };
      else {
        // the shell opens the file as the login user, before the command (and before any sudo) runs
        const n = this.fs.get(parts);
        if (n && n.kind === 'dir') { this.err(`bash: ${name}: Is a directory`); return { code: 1, piped: '' }; }
        if (n) {
          if (!this.can(n, 'w', this.user)) { this.err(`bash: ${name}: Permission denied`); return { code: 1, piped: '' }; }
          if (r.op === '>') n.content = '';
          n.mtime = this.fs.tick();
          t = { kind: 'file', node: n };
        } else {
          const par = this.fs.get(parts.slice(0, -1));
          if (!par || par.kind !== 'dir' || name.endsWith('/')) { this.err(`bash: ${name}: ${par && par.kind !== 'dir' ? 'Not a directory' : name.endsWith('/') && par ? 'Is a directory' : 'No such file or directory'}`); return { code: 1, piped: '' }; }
          if (!this.can(par, 'w', this.user)) { this.err(`bash: ${name}: Permission denied`); return { code: 1, piped: '' }; }
          const made: FileNode = { kind: 'file', content: '', mtime: this.fs.tick(), mode: 0o666 & ~UMASK, owner: this.user, group: USERS[this.user]?.group ?? this.user };
          par.children.set(parts[parts.length - 1], made); par.mtime = this.fs.tick();
          t = { kind: 'file', node: made };
        }
      }
      if (r.fd === 1) outT = t; else if (r.fd === 2) errT = t; else { outT = t; errT = t; }
    }
    const saved = this.out, savedIn = this.stdin, savedTty = this.tty, savedFrom = this.stdinFromFile;
    this.out = []; this.stdin = input; this.tty = outT.kind === 'term'; this.stdinFromFile = fromFile;
    let code = 0, thrown: unknown = null;
    try { code = argv.length ? this.exec(argv) : 0; } catch (e) { thrown = e; }
    const lines = this.out;
    this.out = saved; this.stdin = savedIn; this.tty = savedTty; this.stdinFromFile = savedFrom;
    if (thrown) throw thrown;
    let piped = '';
    for (const l of lines) {
      const t = l.err ? errT : outT;
      if (t.kind === 'term') this.out.push(l);
      else if (t.kind === 'pipe') piped += `${l.text}\n`;
      else if (t.kind === 'file') t.node.content += `${l.text}\n`;
    }
    return { code, piped };
  }

  // ---------------------------------------------------------------- expansion
  private vars(): Record<string, string> {
    return { HOME: this.home, PWD: this.cwd, OLDPWD: this.oldpwd ?? '', USER: this.user, LOGNAME: this.user, SHELL: '/bin/bash', HOSTNAME: 'quest', '?': String(this.lastCode) };
  }

  private expandVars(s: string): string {
    const v = this.vars();
    return s.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*|\?)\}|\$([A-Za-z_][A-Za-z0-9_]*|\?)/g, (_m, a, b) => v[a ?? b] ?? '');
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
        if (!dir || dir.kind !== 'dir' || !this.can(dir, 'r')) continue;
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

  // ---------------------------------------------------------------- helpers (also used by the command modules)
  say(text: string) { this.out.push({ text, err: false }); }
  err(text: string) { this.out.push({ text, err: true }); }
  abs(p: string): string[] { return resolve(this.cwd, p); }
  node(p: string): FsNode | undefined { return this.fs.get(this.abs(p)); }
  /** A trailing slash on a file is "Not a directory". */
  nodeStrict(p: string): { n?: FsNode; notDir?: boolean } {
    const n = this.node(p);
    if (n && n.kind === 'file' && /\/\.?$/.test(p) && p.length > 1) return { notDir: true };
    // a path whose middle part is a file
    if (!n) {
      const parts = this.abs(p);
      for (let i = 1; i < parts.length; i++) { const m = this.fs.get(parts.slice(0, i)); if (m && m.kind === 'file') return { notDir: true }; }
    }
    return { n };
  }
  parent(parts: string[]): DirNode | undefined {
    const d = this.fs.get(parts.slice(0, -1));
    return d && d.kind === 'dir' ? d : undefined;
  }
  touchParent(parts: string[]) { const d = this.parent(parts); if (d) d.mtime = this.fs.tick(); }

  /** May `who` (default: whoever the command runs as) read, write or search/run this node? */
  can(n: FsNode, bit: 'r' | 'w' | 'x', who = this.euser): boolean {
    if (who === 'root') return bit !== 'x' || n.kind === 'dir' || (n.mode & 0o111) !== 0;
    const u = USERS[who];
    const shift = n.owner === who ? 6 : u?.groups.includes(n.group) ? 3 : 0;
    const b = bit === 'r' ? 4 : bit === 'w' ? 2 : 1;
    return ((n.mode >> shift) & b) !== 0;
  }
  /** A new node made by whoever the command runs as. */
  newMeta(dir: boolean): { mode: number; owner: string; group: string; mtime: number } {
    return { mode: (dir ? 0o777 : 0o666) & ~UMASK, owner: this.euser, group: USERS[this.euser]?.group ?? this.euser, mtime: this.fs.tick() };
  }
  /** Lines of standard input, or null when nothing was piped or redirected in. */
  stdinLines(): string[] | null { return this.stdin === null ? null : splitLines(this.stdin); }
  /** Read a file operand for a text command; prints the error and returns null on failure. */
  readFile(cmd: string, op: string, fmt: (op: string, why: string) => string = (o, why) => `${cmd}: ${o}: ${why}`): string | null {
    if (op === '-') return this.stdin ?? '';
    const { n, notDir } = this.nodeStrict(op);
    const why = notDir ? 'Not a directory' : !n ? 'No such file or directory' : n.kind === 'dir' ? 'Is a directory' : !this.can(n, 'r') ? 'Permission denied' : null;
    if (why) { this.err(fmt(op, why)); return null; }
    return (n as FileNode).content;
  }

  exec(argv: string[]): number {
    const [cmd, ...args] = argv;
    try {
      if (cmd.includes('/')) return this.runProgram(cmd, args);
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
        case 'sudo': return this.sudo(args);
        case 'clear': this.cleared = true; return 0;
        case 'true': return 0;
        case 'false': return 1;
        case 'exit': this.err('command-quest: no leaving mid-adventure. (Your last command\'s exit status is what counts: 0 means success.)'); return 1;
        case 'man': case 'help': this.err(`command-quest: use the man page power-up, or the Practice room, to read about ${args[0] ?? 'a command'}.`); return 1;
        default:
          if (MODULES[cmd]) return MODULES[cmd](this, args);
          if (NOT_HERE.includes(cmd)) { this.err(`command-quest: ${cmd} is a real command, but Command Quest doesn't simulate it.`); return 127; }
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
        return cmd === 'ls' || cmd === 'grep' ? 2 : 1;
      }
      throw e;
    }
  }

  // ---------------------------------------------------------------- sudo and programs
  private sudo(args: string[]): number {
    let i = 0, as = 'root';
    while (i < args.length && args[i].startsWith('-')) {
      if (args[i] === '-u' && i + 1 < args.length) { as = args[i + 1]; i += 2; continue; }
      if (args[i] === '--') { i++; break; }
      if (args[i] === '-i' || args[i] === '-s' || args[i] === 'su') { this.err('command-quest: Command Quest runs one command at a time with sudo; a root shell isn\'t part of the game.'); return 1; }
      this.err(`sudo: invalid option -- '${args[i].replace(/^-+/, '').charAt(0)}'`); this.err('usage: sudo -h | -K | -k | -V'); return 1;
    }
    const rest = args.slice(i);
    if (!rest.length) { this.err('usage: sudo -h | -K | -k | -V'); this.err('usage: sudo -v [-ABkNnS] [-g group] [-h host] [-p prompt] [-u user]'); return 1; }
    if (!USERS[as]) { this.err(`sudo: unknown user ${as}`); return 1; }
    if (BUILTINS.includes(rest[0])) { this.err(`sudo: ${rest[0]}: command not found`); return 1; }
    if (this.depth > 4) return 1;
    const prev = this.euser; this.euser = as; this.depth++;
    try { return this.exec(rest); } finally { this.euser = prev; this.depth--; }
  }

  /** ./script.sh: runs each line of an executable text file (no shebang handling beyond skipping it). */
  private runProgram(path: string, args: string[]): number {
    void args;
    const { n, notDir } = this.nodeStrict(path);
    if (notDir) { this.err(`bash: ${path}: Not a directory`); return 126; }
    if (!n) { this.err(`bash: ${path}: No such file or directory`); return 127; }
    if (n.kind === 'dir') { this.err(`bash: ${path}: Is a directory`); return 126; }
    if (!this.can(n, 'x') || !this.can(n, 'r')) { this.err(`bash: ${path}: Permission denied`); return 126; }
    if (this.depth > 3) return 1;
    let code = 0;
    this.depth++;
    try {
      for (const raw of splitLines(n.content)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        for (const { cmd, op } of parse(line).steps) { code = this.runPipeline(cmd); void op; }
      }
    } finally { this.depth--; }
    return code;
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
    if (!this.can(n, 'x')) { this.err(`bash: cd: ${operands[0] ?? target}: Permission denied`); return 1; }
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
      return `${modeString(n)} ${links} ${n.owner} ${n.group} ${szText.padStart(5)} ${date(n.mtime)} ${shown}`;
    };
    const emit = (rows: string[]) => {
      if (long || flags.has('one') || !this.tty) rows.forEach((r) => this.say(r));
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
      if (!this.can(d.n, 'r')) { this.err(`ls: cannot open directory '${d.name}': Permission denied`); code = 2; continue; }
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
    if (operands.length === 0) {
      if (this.stdin === null) { this.err('command-quest: cat with no file name waits for you to type its input. Give it a file name, like cat notes.txt.'); return 1; }
      operands.push('-');
    }
    let code = 0; let num = 1;
    for (const op of operands) {
      const content = this.readFile('cat', op);
      if (content === null) { code = 1; continue; }
      let lines = splitLines(content);
      if (flags.has('squeeze-blank')) lines = lines.filter((l, i) => !(l === '' && i > 0 && lines[i - 1] === ''));
      for (const l of lines) {
        let t = l;
        if (flags.has('show-ends')) t += '$';
        if (flags.has('number-nonblank')) { if (l !== '') t = `${String(num++).padStart(6)}\t${t}`; }
        else if (flags.has('number')) t = `${String(num++).padStart(6)}\t${t}`;
        this.say(t);
      }
      if (op !== '-') this.effects.push({ kind: 'show', path: toPath(this.abs(op)) });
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
            if (!this.can(d, 'w')) { this.err(`mkdir: cannot create directory '${shownPrefix(op, parts.length - 1 - i)}': Permission denied`); code = 1; break; }
            const made: DirNode = { kind: 'dir', children: new Map(), ...this.newMeta(true) };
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
      if (!this.can(par, 'w')) { this.err(`mkdir: cannot create directory '${op}': Permission denied`); code = 1; continue; }
      par.children.set(parts[parts.length - 1], { kind: 'dir', children: new Map(), ...this.newMeta(true) }); par.mtime = this.fs.tick();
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
        if (!this.can(this.parent(parts)!, 'w')) { this.err(`rmdir: failed to remove '${p}': Permission denied`); code = 1; break; }
        if (flags.has('verbose')) this.say(`rmdir: removing directory, '${p}'`);
        this.parent(parts)!.children.delete(parts[parts.length - 1]); this.touchParent(parts);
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
      if (!this.can(this.parent(parts)!, 'w')) { this.err(`rm: cannot remove '${op}': Permission denied`); code = 1; continue; }
      if (n.kind === 'dir') {
        if (!flags.has('recursive')) {
          if (flags.has('dir')) {
            if (n.children.size) { this.err(`rm: cannot remove '${op}': Directory not empty`); code = 1; continue; }
          } else { this.err(`rm: cannot remove '${op}': Is a directory`); code = 1; continue; }
        }
        if (flags.has('verbose')) this.verboseRemove(op, n);
      } else if (flags.has('verbose')) this.say(`removed '${op}'`);
      this.parent(parts)!.children.delete(parts[parts.length - 1]); this.touchParent(parts);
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
      if (cmd === 'cp' && sn.kind === 'file' && !this.can(sn, 'r')) { this.err(`cp: cannot open '${src}' for reading: Permission denied`); code = 1; continue; }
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
        if (cmd === 'cp' && tPar && !tNode) tPar.children.set(tParts[tParts.length - 1], this.copyNode(sn));
        code = 1; continue;
      }
      const par = this.parent(tParts);
      if (!par) {
        this.err(cmd === 'cp' ? `cp: cannot create ${sn.kind === 'dir' ? 'directory' : 'regular file'} '${tShown}': No such file or directory` : `mv: cannot move '${src}' to '${tShown}': No such file or directory`);
        code = 1; continue;
      }
      const srcPar = this.parent(srcParts);
      if (cmd === 'mv' && ((srcPar && !this.can(srcPar, 'w')) || !this.can(par, 'w'))) { this.err(`mv: cannot move '${src}' to '${tShown}': Permission denied`); code = 1; continue; }
      if (cmd === 'cp' && (tNode ? tNode.kind === 'file' && !this.can(tNode, 'w') : !this.can(par, 'w'))) { this.err(`cp: cannot create ${sn.kind === 'dir' ? 'directory' : 'regular file'} '${tShown}': Permission denied`); code = 1; continue; }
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
        par.children.set(name, this.copyNode(sn));
        if (flags.has('verbose')) this.verboseCopy(src, tShown, sn);
      } else {
        this.parent(srcParts)!.children.delete(srcParts[srcParts.length - 1]); this.touchParent(srcParts);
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

  /** A fresh copy made by whoever runs cp: new owner, the source's mode less the umask. */
  private copyNode(n: FsNode): FsNode {
    const meta = { mode: n.mode & ~UMASK & 0o777, owner: this.euser, group: USERS[this.euser]?.group ?? this.euser, mtime: this.fs.tick() };
    if (n.kind === 'file') return { kind: 'file', content: n.content, ...meta };
    return { kind: 'dir', ...meta, children: new Map([...n.children].map(([k, v]) => [k, this.copyNode(v)])) };
  }

  private merge(into: DirNode, from: DirNode) {
    for (const [name, n] of from.children) {
      const ex = into.children.get(name);
      if (ex && ex.kind === 'dir' && n.kind === 'dir') this.merge(ex, n);
      else if (!ex || ex.kind === n.kind) into.children.set(name, this.copyNode(n));
    }
  }

  private verboseCopy(src: string, dst: string, n: FsNode) {
    this.say(`'${src}' -> '${dst}'`);
    if (n.kind === 'dir') for (const [name, ch] of n.children) this.verboseCopy(`${src.replace(/\/$/, '')}/${name}`, `${dst}/${name}`, ch);
  }
}

// ------------------------------------------------------------------ helpers
/** Lines of a text, without the final newline's empty line. */
export function splitLines(s: string): string[] { return s === '' ? [] : s.replace(/\n$/, '').split('\n'); }
const dirLinks = (n: FsNode) => (n.kind === 'dir' ? 2 + [...n.children.values()].filter((c) => c.kind === 'dir').length : 1);
function human(b: number): string {
  if (b < 1024) return String(b);
  const u = ['K', 'M', 'G']; let v = b / 1024, i = 0;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return v < 10 ? `${Math.ceil(v * 10) / 10}${u[i]}` : `${Math.ceil(v)}${u[i]}`;
}
const MONTH = 'Dec';
export function date(mtime: number): string {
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
