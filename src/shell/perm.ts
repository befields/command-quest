// World 3's permission tools with GNU coreutils behaviour: chmod (octal and symbolic modes), chown,
// chgrp, touch, whoami and id. Only a file's owner (or root) may chmod it; only root may give a file
// away with chown. sudo itself lives in shell.ts.
import type { CmdFn } from './shell.ts';
import { USERS, GROUPS } from './users.ts';
import { parseOptions, SPECS } from './options.ts';
import { UMASK, type FsNode, type FileNode } from './fs.ts';

const octal = (m: number) => m.toString(8).padStart(4, '0');

/** Apply a chmod mode (octal or symbolic) to a current mode. Returns null if the mode is invalid. */
export function applyMode(spec: string, cur: number, isDir: boolean): number | null {
  if (/^[0-7]{1,4}$/.test(spec)) {
    const v = parseInt(spec, 8);
    // GNU: a directory keeps its set-user/group-ID bits unless the octal mode has 5+ digits
    return isDir && spec.length < 5 ? (v & 0o7777) | (cur & 0o6000) : v & 0o7777;
  }
  let mode = cur;
  for (const clause of spec.split(',')) {
    const m = /^([ugoa]*)((?:[-+=][rwxXstugo]*)+)$/.exec(clause);
    if (!m) return null;
    const who = m[1];
    const whoBits = who === '' ? 0o7777 : [...who].reduce((a, c) => a | (c === 'u' ? 0o4700 : c === 'g' ? 0o2070 : c === 'o' ? 0o1007 : 0o7777), 0);
    // no "who": like a, but bits set in the umask are left alone
    const keep = who === '' ? UMASK : 0;
    for (const act of m[2].match(/[-+=][rwxXstugo]*/g)!) {
      const op = act[0];
      let bits = 0;
      for (const p of act.slice(1)) {
        if (p === 'r') bits |= 0o444;
        else if (p === 'w') bits |= 0o222;
        else if (p === 'x') bits |= 0o111;
        else if (p === 'X') { if (isDir || (mode & 0o111)) bits |= 0o111; }
        else if (p === 's') bits |= 0o6000;
        else if (p === 't') bits |= 0o1000;
        else { const v = (mode >> (p === 'u' ? 6 : p === 'g' ? 3 : 0)) & 7; bits |= (v << 6) | (v << 3) | v; }
      }
      bits &= whoBits & ~keep;
      if (op === '+') mode |= bits;
      else if (op === '-') mode &= ~bits;
      else {
        const clear = ((whoBits & 0o1777) | (isDir ? 0 : whoBits & 0o6000)) & ~keep;
        mode = (mode & ~clear) | bits;
      }
    }
  }
  return mode & 0o7777;
}

function walkNodes(n: FsNode, shown: string, recursive: boolean, f: (n: FsNode, shown: string) => void) {
  f(n, shown);
  if (recursive && n.kind === 'dir') for (const [name, c] of [...n.children].sort(([a], [b]) => (a < b ? -1 : 1))) walkNodes(c, `${shown.replace(/\/+$/, '')}/${name}`, true, f);
}

const chmod: CmdFn = (sh, args) => {
  // -R -v -c -f (and long options) are options; -r, -w, -x and friends are modes
  const optArgs: string[] = [], rest: string[] = [];
  for (const a of args) (/^-[Rvcf]+$/.test(a) || /^--./.test(a) ? optArgs : rest).push(a);
  const { flags } = parseOptions('chmod', optArgs, SPECS.chmod);
  const modeArg = rest.shift() ?? null;
  if (modeArg === null) { sh.err('chmod: missing operand'); sh.err("Try 'chmod --help' for more information."); return 1; }
  if (!rest.length) { sh.err(`chmod: missing operand after '${modeArg}'`); sh.err("Try 'chmod --help' for more information."); return 1; }
  if (applyMode(modeArg, 0o644, false) === null) { sh.err(`chmod: invalid mode: '${modeArg}'`); sh.err("Try 'chmod --help' for more information."); return 1; }
  let code = 0;
  for (const op of rest) {
    const { n, notDir } = sh.nodeStrict(op);
    if (!n) { if (!flags.has('silent')) sh.err(`chmod: cannot access '${op}': ${notDir ? 'Not a directory' : 'No such file or directory'}`); code = 1; continue; }
    walkNodes(n, op, flags.has('recursive'), (node, shown) => {
      if (sh.euser !== 'root' && node.owner !== sh.euser) { if (!flags.has('silent')) sh.err(`chmod: changing permissions of '${shown}': Operation not permitted`); code = 1; return; }
      const before = node.mode;
      node.mode = applyMode(modeArg!, node.mode, node.kind === 'dir')!;
      const verb = flags.has('verbose') || (flags.has('changes') && before !== node.mode);
      if (verb) sh.say(before === node.mode ? `mode of '${shown}' retained as ${octal(before)} (${modeText(node)})` : `mode of '${shown}' changed from ${octal(before)} (${modeText({ ...node, mode: before } as FsNode)}) to ${octal(node.mode)} (${modeText(node)})`);
    });
  }
  return code;
};
const modeText = (n: FsNode) => {
  const m = n.mode, t = (b: number, c: string) => (m & b ? c : '-');
  return t(0o400, 'r') + t(0o200, 'w') + (m & 0o4000 ? (m & 0o100 ? 's' : 'S') : t(0o100, 'x'))
    + t(0o40, 'r') + t(0o20, 'w') + (m & 0o2000 ? (m & 0o10 ? 's' : 'S') : t(0o10, 'x'))
    + t(0o4, 'r') + t(0o2, 'w') + (m & 0o1000 ? (m & 0o1 ? 't' : 'T') : t(0o1, 'x'));
};

function owners(cmd: 'chown' | 'chgrp'): CmdFn {
  return (sh, args) => {
    const { flags, operands } = parseOptions(cmd, args, SPECS[cmd]);
    if (!operands.length) { sh.err(`${cmd}: missing operand`); sh.err(`Try '${cmd} --help' for more information.`); return 1; }
    const spec = operands.shift()!;
    if (!operands.length) { sh.err(`${cmd}: missing operand after '${spec}'`); sh.err(`Try '${cmd} --help' for more information.`); return 1; }
    let user: string | null = null, group: string | null = null;
    if (cmd === 'chgrp') group = spec;
    else {
      const m = /^([^:.]*)(?:[:.](.*))?$/.exec(spec)!;
      if (!spec.includes(':') && spec.includes('.')) sh.err("chown: warning: '.' should be ':'");
      user = m[1] || null;
      if (m[2] !== undefined) group = m[2] === '' && user ? USERS[user]?.group ?? null : m[2] || null;
      if (user && !USERS[user]) { sh.err(`chown: invalid user: '${spec}'`); return 1; }
      if (m[2] === '' && user && !group) { sh.err(`chown: invalid spec: '${spec}'`); return 1; }
    }
    if (group && GROUPS[group] === undefined) { sh.err(cmd === 'chgrp' ? `chgrp: invalid group: '${group}'` : `chown: invalid group: '${spec}'`); return 1; }
    let code = 0;
    for (const op of operands) {
      const { n, notDir } = sh.nodeStrict(op);
      if (!n) { if (!flags.has('silent')) sh.err(`${cmd}: cannot access '${op}': ${notDir ? 'Not a directory' : 'No such file or directory'}`); code = 1; continue; }
      walkNodes(n, op, flags.has('recursive'), (node, shown) => {
        const newUser = user ?? node.owner, newGroup = group ?? node.group;
        const root = sh.euser === 'root';
        const allowed = root || (node.owner === sh.euser && newUser === node.owner && (newGroup === node.group || USERS[sh.euser]?.groups.includes(newGroup)));
        if (!allowed) {
          if (!flags.has('silent')) sh.err(user && user !== node.owner ? `${cmd}: changing ownership of '${shown}': Operation not permitted` : `${cmd}: changing group of '${shown}': Operation not permitted`);
          code = 1; return;
        }
        const changed = node.owner !== newUser || node.group !== newGroup;
        const was = `${node.owner}:${node.group}`;
        node.owner = newUser; node.group = newGroup;
        if (flags.has('verbose') || (flags.has('changes') && changed)) {
          // the same wording as GNU coreutils (describe_change in chown-core.c)
          const quoted = `'${shown}'`;
          if (cmd === 'chgrp') sh.say(changed ? `changed group of ${quoted} from ${was.split(':')[1]} to ${newGroup}` : `group of ${quoted} retained as ${newGroup}`);
          else if (!user) sh.say(changed ? `changed ownership of ${quoted} from ${was} to :${newGroup}` : `group of ${quoted} retained as ${newGroup}`);
          else if (group === null) sh.say(changed ? `changed ownership of ${quoted} from ${was.split(':')[0]} to ${newUser}` : `ownership of ${quoted} retained as ${newUser}`);
          else sh.say(changed ? `changed ownership of ${quoted} from ${was} to ${newUser}:${newGroup}` : `ownership of ${quoted} retained as ${newUser}:${newGroup}`);
        }
      });
    }
    return code;
  };
}

const touch: CmdFn = (sh, args) => {
  const { flags, operands } = parseOptions('touch', args, SPECS.touch);
  if (!operands.length) { sh.err('touch: missing file operand'); sh.err("Try 'touch --help' for more information."); return 1; }
  let code = 0;
  for (const op of operands) {
    const parts = sh.abs(op);
    const { n, notDir } = sh.nodeStrict(op);
    if (n) {
      if (!sh.can(n, 'w') && n.owner !== sh.euser && sh.euser !== 'root') { sh.err(`touch: cannot touch '${op}': Permission denied`); code = 1; continue; }
      n.mtime = sh.fs.tick(); continue;
    }
    if (flags.has('no-create')) continue;
    const par = sh.parent(parts);
    if (notDir || !par) { sh.err(`touch: cannot touch '${op}': ${notDir ? 'Not a directory' : 'No such file or directory'}`); code = 1; continue; }
    if (!sh.can(par, 'w')) { sh.err(`touch: cannot touch '${op}': Permission denied`); code = 1; continue; }
    const made: FileNode = { kind: 'file', content: '', ...sh.newMeta(false) };
    par.children.set(parts[parts.length - 1], made); par.mtime = sh.fs.tick();
  }
  return code;
};

const whoami: CmdFn = (sh, args) => {
  if (args.length) { sh.err(`whoami: extra operand '${args[0]}'`); sh.err("Try 'whoami --help' for more information."); return 1; }
  sh.say(sh.euser); return 0;
};

const id: CmdFn = (sh, args) => {
  const { flags, operands } = parseOptions('id', args, SPECS.id);
  const name = operands[0] ?? sh.euser;
  const u = USERS[name];
  if (!u) { sh.err(`id: '${name}': no such user`); return 1; }
  const gid = (g: string) => GROUPS[g];
  if (flags.has('user')) { sh.say(flags.has('name') ? name : String(u.uid)); return 0; }
  if (flags.has('group')) { sh.say(flags.has('name') ? u.group : String(gid(u.group))); return 0; }
  if (flags.has('groups')) { sh.say(u.groups.map((g) => (flags.has('name') ? g : String(gid(g)))).join(' ')); return 0; }
  if (flags.has('name')) { sh.err('id: cannot print only names or real IDs in default format'); return 1; }
  sh.say(`uid=${u.uid}(${name}) gid=${gid(u.group)}(${u.group}) groups=${u.groups.map((g) => `${gid(g)}(${g})`).join(',')}`);
  return 0;
};

/** groups [USER]: the same as id -Gn */
const groups: CmdFn = (sh, args) => {
  if (args.length > 1) { for (const u of args) { if (!USERS[u]) { sh.err(`groups: '${u}': no such user`); return 1; } sh.say(`${u} : ${USERS[u].groups.join(' ')}`); } return 0; }
  const u = args[0] ?? sh.euser;
  if (!USERS[u]) { sh.err(`groups: '${u}': no such user`); return 1; }
  sh.say(args.length ? `${u} : ${USERS[u].groups.join(' ')}` : USERS[u].groups.join(' '));
  return 0;
};

export const PERM_COMMANDS: Record<string, CmdFn> = { chmod, chown: owners('chown'), chgrp: owners('chgrp'), touch, whoami, id, groups };
