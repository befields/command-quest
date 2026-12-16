// GNU-style option parsing: grouped short options (-la), long options with unique-prefix
// abbreviation (--rec for --recursive), --name=value, and `--` to end options.

export interface OptSpec {
  /** short letter → flag key */
  short: Record<string, string>;
  /** long name → flag key */
  long: Record<string, string>;
  /** flag keys that take a value (e.g. cp -t DIR) */
  withArg?: string[];
}

export interface Parsed { flags: Set<string>; values: Record<string, string>; operands: string[]; /** every value given, in order (grep -e a -e b) */ all: Record<string, string[]> }
export class OptError extends Error {}

export function parseOptions(cmd: string, args: string[], spec: OptSpec): Parsed {
  const flags = new Set<string>(), values: Record<string, string> = {}, operands: string[] = [], all: Record<string, string[]> = {};
  const takes = (k: string) => spec.withArg?.includes(k) ?? false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') { operands.push(...args.slice(i + 1)); break; }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const name = a.slice(2, eq < 0 ? undefined : eq);
      const exact = spec.long[name];
      const matches = exact ? [name] : Object.keys(spec.long).filter((l) => l.startsWith(name));
      const keys = new Set(matches.map((m) => spec.long[m]));
      if (keys.size === 0) throw new OptError(`${cmd}: unrecognized option '${a}'`);
      if (keys.size > 1) throw new OptError(`${cmd}: option '${a}' is ambiguous`);
      const key = [...keys][0];
      if (takes(key)) {
        if (eq >= 0) { values[key] = a.slice(eq + 1); (all[key] ??= []).push(values[key]); }
        else if (i + 1 < args.length) { values[key] = args[++i]; (all[key] ??= []).push(values[key]); }
        else throw new OptError(`${cmd}: option '--${matches[0]}' requires an argument`);
      } else if (eq >= 0) throw new OptError(`${cmd}: option '--${matches[0]}' doesn't allow an argument`);
      flags.add(key);
      continue;
    }
    if (a.startsWith('-') && a.length > 1) {
      for (let j = 1; j < a.length; j++) {
        const key = spec.short[a[j]];
        if (!key) throw new OptError(`${cmd}: invalid option -- '${a[j]}'`);
        flags.add(key);
        if (takes(key)) {
          const rest = a.slice(j + 1);
          if (rest) { values[key] = rest; (all[key] ??= []).push(rest); }
          else if (i + 1 < args.length) { values[key] = args[++i]; (all[key] ??= []).push(values[key]); }
          else throw new OptError(`${cmd}: option requires an argument -- '${a[j]}'`);
          break;
        }
      }
      continue;
    }
    operands.push(a);
  }
  return { flags, values, operands, all };
}

/** Option tables, shared by the commands and by the typing feedback (token hits). */
export const SPECS: Record<string, OptSpec> = {
  ls: {
    short: { a: 'all', A: 'almost-all', l: 'long', h: 'human', '1': 'one', F: 'classify', d: 'directory', r: 'reverse', t: 'time', S: 'size', R: 'recursive' },
    long: { all: 'all', 'almost-all': 'almost-all', 'human-readable': 'human', classify: 'classify', directory: 'directory', reverse: 'reverse', recursive: 'recursive' },
  },
  cd: { short: { L: 'logical', P: 'physical' }, long: {} },
  pwd: { short: { L: 'logical', P: 'physical' }, long: {} },
  cat: {
    short: { n: 'number', b: 'number-nonblank', E: 'show-ends', s: 'squeeze-blank' },
    long: { number: 'number', 'number-nonblank': 'number-nonblank', 'show-ends': 'show-ends', 'squeeze-blank': 'squeeze-blank' },
  },
  cp: {
    short: { r: 'recursive', R: 'recursive', a: 'archive', i: 'interactive', n: 'no-clobber', f: 'force', v: 'verbose', p: 'preserve', t: 'target' },
    long: { recursive: 'recursive', archive: 'archive', interactive: 'interactive', 'no-clobber': 'no-clobber', force: 'force', verbose: 'verbose', 'target-directory': 'target' },
    withArg: ['target'],
  },
  mv: {
    short: { i: 'interactive', n: 'no-clobber', f: 'force', v: 'verbose', t: 'target' },
    long: { interactive: 'interactive', 'no-clobber': 'no-clobber', force: 'force', verbose: 'verbose', 'target-directory': 'target' },
    withArg: ['target'],
  },
  mkdir: { short: { p: 'parents', v: 'verbose' }, long: { parents: 'parents', verbose: 'verbose' } },
  rm: {
    short: { r: 'recursive', R: 'recursive', f: 'force', i: 'interactive', I: 'interactive-once', v: 'verbose', d: 'dir' },
    long: { recursive: 'recursive', force: 'force', verbose: 'verbose', dir: 'dir' },
  },
  rmdir: { short: { p: 'parents', v: 'verbose' }, long: { parents: 'parents', verbose: 'verbose' } },
  echo: { short: {}, long: {} },
  grep: {
    short: { i: 'icase', y: 'icase', v: 'invert', c: 'count', n: 'number', l: 'files-with', L: 'files-without', r: 'recursive', R: 'recursive', w: 'word', x: 'line', E: 'extended', F: 'fixed', G: 'basic', o: 'only', h: 'no-filename', H: 'with-filename', q: 'quiet', s: 'no-messages', e: 'regexp' },
    long: { 'ignore-case': 'icase', 'invert-match': 'invert', count: 'count', 'line-number': 'number', 'files-with-matches': 'files-with', 'files-without-match': 'files-without', recursive: 'recursive', 'dereference-recursive': 'recursive', 'word-regexp': 'word', 'line-regexp': 'line', 'extended-regexp': 'extended', 'fixed-strings': 'fixed', 'basic-regexp': 'basic', 'only-matching': 'only', 'no-filename': 'no-filename', 'with-filename': 'with-filename', quiet: 'quiet', silent: 'quiet', 'no-messages': 'no-messages', regexp: 'regexp', include: 'include', exclude: 'exclude', 'exclude-dir': 'exclude-dir' },
    withArg: ['regexp', 'include', 'exclude', 'exclude-dir'],
  },
  head: { short: { n: 'lines', c: 'bytes', q: 'quiet', v: 'verbose' }, long: { lines: 'lines', bytes: 'bytes', quiet: 'quiet', silent: 'quiet', verbose: 'verbose' }, withArg: ['lines', 'bytes'] },
  tail: { short: { n: 'lines', c: 'bytes', q: 'quiet', v: 'verbose', f: 'follow', F: 'follow' }, long: { lines: 'lines', bytes: 'bytes', quiet: 'quiet', silent: 'quiet', verbose: 'verbose', follow: 'follow' }, withArg: ['lines', 'bytes'] },
  sort: {
    short: { r: 'reverse', n: 'numeric', u: 'unique', f: 'icase', k: 'key', t: 'sep', b: 'blanks', o: 'output', s: 'stable' },
    long: { reverse: 'reverse', 'numeric-sort': 'numeric', unique: 'unique', 'ignore-case': 'icase', key: 'key', 'field-separator': 'sep', 'ignore-leading-blanks': 'blanks', output: 'output', stable: 'stable' },
    withArg: ['key', 'sep', 'output'],
  },
  uniq: { short: { c: 'count', d: 'repeated', u: 'unique', i: 'icase' }, long: { count: 'count', repeated: 'repeated', unique: 'unique', 'ignore-case': 'icase' } },
  wc: { short: { l: 'lines', w: 'words', c: 'bytes', m: 'chars', L: 'max' }, long: { lines: 'lines', words: 'words', bytes: 'bytes', chars: 'chars', 'max-line-length': 'max' } },
  cut: {
    short: { d: 'delim', f: 'fields', c: 'chars', b: 'bytes', s: 'only-delimited' },
    long: { delimiter: 'delim', fields: 'fields', characters: 'chars', bytes: 'bytes', 'only-delimited': 'only-delimited' },
    withArg: ['delim', 'fields', 'chars', 'bytes'],
  },
  tee: { short: { a: 'append' }, long: { append: 'append' } },
  touch: { short: { c: 'no-create', a: 'atime', m: 'mtime' }, long: { 'no-create': 'no-create' } },
  chmod: { short: { R: 'recursive', v: 'verbose', c: 'changes', f: 'silent' }, long: { recursive: 'recursive', verbose: 'verbose', changes: 'changes', silent: 'silent', quiet: 'silent' } },
  chown: { short: { R: 'recursive', v: 'verbose', c: 'changes', f: 'silent' }, long: { recursive: 'recursive', verbose: 'verbose', changes: 'changes', silent: 'silent', quiet: 'silent' } },
  chgrp: { short: { R: 'recursive', v: 'verbose', c: 'changes', f: 'silent' }, long: { recursive: 'recursive', verbose: 'verbose', changes: 'changes', silent: 'silent', quiet: 'silent' } },
  id: { short: { u: 'user', g: 'group', G: 'groups', n: 'name', a: 'ignored' }, long: { user: 'user', group: 'group', groups: 'groups', name: 'name' } },
  whoami: { short: {}, long: {} },
  sudo: { short: { u: 'user' }, long: { user: 'user' }, withArg: ['user'] },
  dnf: { short: { y: 'yes', q: 'quiet' }, long: { assumeyes: 'yes', quiet: 'quiet', installed: 'installed' } },
  rpm: { short: { q: 'query', a: 'all', i: 'info', l: 'list' }, long: { query: 'query', all: 'all', info: 'info', list: 'list' } },
  systemctl: { short: { q: 'quiet', a: 'all', l: 'full', t: 'type' }, long: { now: 'now', quiet: 'quiet', all: 'all', 'no-pager': 'no-pager', full: 'full', type: 'type', state: 'state', failed: 'failed' }, withArg: ['type', 'state'] },
};

/** Is `tok` an option this command accepts? (For typing feedback.) */
export function isValidOption(cmd: string, tok: string): boolean {
  const spec = SPECS[cmd]; if (!spec) return false;
  try { parseOptions(cmd, spec.withArg?.length ? [tok, 'x'] : [tok], spec); return true; } catch { return false; }
}
