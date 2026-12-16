// World 4's search tool: GNU find with the common tests (-name, -iname, -path, -type, -user,
// -group, -perm, -empty, -size), depth limits (-maxdepth, -mindepth), operators (! -not -a -and -o
// -or and parentheses) and actions (-print, -delete, -exec … {} \; and -exec … {} +). Directories are
// read in name order, so output is stable (real find uses the order the filesystem returns).
import { applyMode } from './perm.ts';
import type { CmdFn } from './shell.ts';
import { USERS, GROUPS } from './users.ts';
import { size } from './fs.ts';
import { toPath, type FsNode, type DirNode } from './fs.ts';

interface Ctx { path: string; parts: string[]; node: FsNode; depth: number; name: string }
type Expr = (c: Ctx) => boolean;

class FindError extends Error {}

/** Shell-style pattern for -name and -path: * ? [..] with no special treatment of /. */
function fnmatch(pat: string, icase: boolean): RegExp {
  let re = '^';
  for (let i = 0; i < pat.length; i++) {
    const c = pat[i];
    if (c === '\\' && i + 1 < pat.length) { re += pat[++i].replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'); continue; }
    if (c === '*') re += '.*';
    else if (c === '?') re += '.';
    else if (c === '[') {
      const j = pat.indexOf(']', i + 2);
      if (j < 0) { re += '\\['; continue; }
      let body = pat.slice(i + 1, j); if (body.startsWith('!')) body = `^${body.slice(1)}`;
      re += `[${body.replace(/\\/g, '\\\\')}]`; i = j;
    } else re += c.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
  }
  return new RegExp(`${re}$`, icase ? 'i' : '');
}

const find: CmdFn = (sh, args) => {
  let i = 0;
  const starts: string[] = [];
  while (i < args.length && !args[i].startsWith('-') && args[i] !== '!' && args[i] !== '(') starts.push(args[i++]);
  if (!starts.length) starts.push('.');
  const toks = args.slice(i);
  let maxdepth = Infinity, mindepth = 0, hasAction = false;
  const later: (() => void)[] = [];
  const deletions: Ctx[] = [];
  let code = 0;

  // ---- parse the expression (recursive descent: or → and → not → primary)
  let p = 0;
  const peek = () => toks[p];
  const need = (what: string) => { if (p >= toks.length) throw new FindError(`find: missing argument to \`${what}'`); return toks[p++]; };
  const parseOr = (): Expr => {
    let left = parseAnd();
    while (peek() === '-o' || peek() === '-or') { p++; const l = left, r = parseAnd(); left = (c) => l(c) || r(c); }
    return left;
  };
  const parseAnd = (): Expr => {
    let left = parseNot();
    while (p < toks.length && peek() !== '-o' && peek() !== '-or' && peek() !== ')') {
      if (peek() === '-a' || peek() === '-and') p++;
      const l = left, r = parseNot(); left = (c) => l(c) && r(c);
    }
    return left;
  };
  const parseNot = (): Expr => {
    if (peek() === '!' || peek() === '-not') { p++; const e = parseNot(); return (c) => !e(c); }
    return parsePrimary();
  };
  const parsePrimary = (): Expr => {
    const t = toks[p++];
    switch (t) {
      case '(': { const e = parseOr(); if (toks[p++] !== ')') throw new FindError("find: invalid expression; I was expecting to find a ')' somewhere but did not see one."); return e; }
      case '-name': case '-iname': { const re = fnmatch(need(t), t === '-iname'); return (c) => re.test(c.name); }
      case '-path': case '-wholename': case '-ipath': { const re = fnmatch(need(t), t === '-ipath'); return (c) => re.test(c.path); }
      case '-type': {
        const v = need(t);
        if (!/^[fdlbcps](,[fdlbcps])*$/.test(v)) throw new FindError(`find: Unknown argument to -type: ${v}`);
        const kinds = v.split(',');
        return (c) => kinds.includes(c.node.kind === 'dir' ? 'd' : 'f');
      }
      case '-user': { const v = need(t); if (!USERS[v]) throw new FindError(`find: '${v}' is not the name of a known user`); return (c) => c.node.owner === v; }
      case '-group': { const v = need(t); if (GROUPS[v] === undefined) throw new FindError(`find: '${v}' is not the name of an existing group`); return (c) => c.node.group === v; }
      case '-perm': {
        const v = need(t);
        // octal (644) or symbolic (u+x, o=w, g+w,o+w); symbolic modes start from 000, as in GNU find
        const m = /^([-/]?)(.+)$/.exec(v)!;
        const bits = /^[0-7]{1,4}$/.test(m[2]) ? parseInt(m[2], 8) : /^[ugoa]*[-+=][rwxXst]*(,[ugoa]*[-+=][rwxXst]*)*$/.test(m[2]) ? applyMode(m[2].replace(/(^|,)([-+=])/g, '$1a$2'), 0, false) : null;
        if (bits === null) throw new FindError(`find: invalid mode '${v}'`);
        if (m[1] === '-') return (c) => (c.node.mode & bits) === bits;
        if (m[1] === '/') return (c) => bits === 0 || (c.node.mode & bits) !== 0;
        return (c) => (c.node.mode & 0o7777) === bits;
      }
      case '-empty': return (c) => (c.node.kind === 'dir' ? c.node.children.size === 0 : c.node.content === '');
      case '-size': {
        const v = need(t);
        const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(v);
        if (!m) throw new FindError(`find: invalid -size type \`${v.slice(-1)}'`);
        const unit = m[3] === 'c' ? 1 : m[3] === 'k' ? 1024 : m[3] === 'M' ? 1048576 : m[3] === 'G' ? 1073741824 : 512;
        const n = Number(m[2]);
        return (c) => { const s = Math.ceil(size(c.node) / unit); return m[1] === '+' ? s > n : m[1] === '-' ? s < n : s === n; };
      }
      case '-maxdepth': case '-mindepth': {
        const v = need(t);
        if (!/^\d+$/.test(v)) throw new FindError(`find: Expected a positive decimal integer argument to ${t}, but got '${v}'`);
        if (t === '-maxdepth') maxdepth = Number(v); else mindepth = Number(v);
        return () => true;
      }
      case '-print': hasAction = true; return (c) => { sh.say(c.path); return true; };
      case '-delete': hasAction = true; return (c) => { deletions.push(c); return true; };
      case '-exec': case '-ok': {
        hasAction = true;
        const cmd: string[] = [];
        while (p < toks.length && toks[p] !== ';' && toks[p] !== '+') cmd.push(toks[p++]);
        if (p >= toks.length || !cmd.length) throw new FindError(`find: missing argument to \`${t}'`);
        const plus = toks[p++] === '+';
        if (plus) {
          if (cmd[cmd.length - 1] !== '{}') throw new FindError(`find: missing argument to \`${t}'`);
          const batch: string[] = [];
          later.push(() => { if (batch.length) { const r = sh.exec([...cmd.slice(0, -1), ...batch]); if (r !== 0) code = 1; } });
          return (c) => { batch.push(c.path); return true; };
        }
        return (c) => sh.exec(cmd.map((a) => a.replaceAll('{}', c.path))) === 0;
      }
      case '-true': return () => true;
      case '-false': return () => false;
      case undefined: throw new FindError('find: expected an expression');
      default:
        if (t.startsWith('-')) throw new FindError(`find: unknown predicate \`${t}'`);
        throw new FindError(`find: paths must precede expression: \`${t}'`);
    }
  };

  let expr: Expr;
  try {
    expr = toks.length ? parseOr() : () => true;
    if (p < toks.length) throw new FindError(`find: unexpected extra predicate '${toks[p]}'`);
  } catch (e) {
    if (e instanceof FindError) { sh.err(e.message); return 1; }
    throw e;
  }
  const run: Expr = hasAction ? expr : (c) => { if (expr(c)) sh.say(c.path); return true; };

  const visit = (c: Ctx) => {
    if (c.depth >= mindepth) run(c);
    if (c.node.kind !== 'dir' || c.depth >= maxdepth) return;
    if (!sh.can(c.node, 'r') || !sh.can(c.node, 'x')) { sh.err(`find: '${c.path}': Permission denied`); code = 1; return; }
    for (const name of [...c.node.children.keys()].sort()) {
      const child = (c.node as DirNode).children.get(name);
      if (!child) continue; // removed by an earlier -exec
      visit({ path: c.path === '/' ? `/${name}` : `${c.path.replace(/\/+$/, '')}/${name}`, parts: [...c.parts, name], node: child, depth: c.depth + 1, name });
    }
  };
  for (const s of starts) {
    const { n, notDir } = sh.nodeStrict(s);
    if (!n) { sh.err(`find: '${s}': ${notDir ? 'Not a directory' : 'No such file or directory'}`); code = 1; continue; }
    const parts = sh.abs(s);
    visit({ path: s, parts, node: n, depth: 0, name: s === '/' ? '/' : s.replace(/\/+$/, '').split('/').pop() || s });
  }
  for (const f of later) f();
  // -delete works depth first: deepest paths go first
  for (const c of deletions.sort((a, b) => b.parts.length - a.parts.length)) {
    if (c.parts.length === 0 || c.path === '.') continue;
    const par = sh.fs.get(c.parts.slice(0, -1));
    if (!par || par.kind !== 'dir') continue;
    if (c.node.kind === 'dir' && c.node.children.size) { sh.err(`find: cannot delete '${c.path}': Directory not empty`); code = 1; continue; }
    if (!sh.can(par, 'w')) { sh.err(`find: cannot delete '${c.path}': Permission denied`); code = 1; continue; }
    par.children.delete(c.parts[c.parts.length - 1]); par.mtime = sh.fs.tick();
  }
  void toPath;
  return code;
};

export const FIND_COMMANDS: Record<string, CmdFn> = { find };
