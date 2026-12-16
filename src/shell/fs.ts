// A small in-memory Linux filesystem: directories, regular files, hidden (dot) names, a clock for
// modification times, and an owner, group and permission bits on every node. No symlinks.

export interface Meta { mtime: number; mode: number; owner: string; group: string }
export interface FileNode extends Meta { kind: 'file'; content: string }
export interface DirNode extends Meta { kind: 'dir'; children: Map<string, FsNode> }
export type FsNode = FileNode | DirNode;

/** One entry of a spec: file content, null for a directory, or an object with owner and mode. */
export interface NodeSpec { content?: string; dir?: boolean; mode?: number; owner?: string; group?: string }
/** A spec for building a filesystem: path → entry. Order sets mtimes. Everything belongs to op
 *  (mode 644 for files, 755 for folders) unless the entry says otherwise. */
export type FsSpec = Record<string, string | null | NodeSpec>;

export const DEFAULT_USER = 'op';
export const UMASK = 0o022;

export class Fs {
  root: DirNode;
  clock: number;

  constructor(root?: DirNode, clock = 1000) {
    this.root = root ?? { kind: 'dir', children: new Map(), mtime: 0, mode: 0o755, owner: DEFAULT_USER, group: DEFAULT_USER };
    this.clock = clock;
  }

  static from(spec: FsSpec): Fs {
    const fs = new Fs();
    for (const [p, raw] of Object.entries(spec)) {
      const parts = splitPath(p);
      const s: NodeSpec = raw === null ? { dir: true } : typeof raw === 'string' ? { content: raw } : raw;
      if (s.dir || s.content === undefined) {
        const d = fs.mkdirp(parts);
        if (s.mode !== undefined) d.mode = s.mode;
        if (s.owner) { d.owner = s.owner; d.group = s.group ?? s.owner; }
        if (s.group) d.group = s.group;
      } else {
        const dir = fs.mkdirp(parts.slice(0, -1));
        const owner = s.owner ?? DEFAULT_USER;
        dir.children.set(parts[parts.length - 1], { kind: 'file', content: s.content, mtime: fs.tick(), mode: s.mode ?? 0o644, owner, group: s.group ?? owner });
      }
    }
    return fs;
  }

  tick(): number { return ++this.clock; }

  clone(): Fs { return new Fs(cloneNode(this.root) as DirNode, this.clock); }

  private mkdirp(parts: string[]): DirNode {
    let d = this.root;
    for (const name of parts) {
      let next = d.children.get(name);
      if (!next) { next = { kind: 'dir', children: new Map(), mtime: this.tick(), mode: 0o755, owner: DEFAULT_USER, group: DEFAULT_USER }; d.children.set(name, next); }
      if (next.kind !== 'dir') throw new Error(`spec: ${name} is a file`);
      d = next;
    }
    return d;
  }

  /** Look up an absolute, normalized path (array of names). */
  get(parts: string[]): FsNode | undefined {
    let n: FsNode = this.root;
    for (const name of parts) {
      if (n.kind !== 'dir') return undefined;
      const next: FsNode | undefined = n.children.get(name);
      if (!next) return undefined;
      n = next;
    }
    return n;
  }

  /** Every path in the tree with its kind, owner, mode and content, sorted: the basis for comparing
   *  two filesystems. Fields are tab-separated: path, "owner:group mode", content. */
  snapshot(): string[] {
    const out: string[] = [];
    const walk = (d: DirNode, prefix: string) => {
      for (const [name, n] of [...d.children].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
        const p = `${prefix}/${name}`;
        const meta = `${n.owner}:${n.group} ${n.mode.toString(8).padStart(4, '0')}`;
        if (n.kind === 'dir') { out.push(`${p}/\t${meta}`); walk(n, p); } else out.push(`${p}\t${meta}\t${n.content}`);
      }
    };
    walk(this.root, '');
    return out;
  }
}

function cloneNode(n: FsNode): FsNode {
  if (n.kind === 'file') return { ...n };
  return { ...n, children: new Map([...n.children].map(([k, v]) => [k, cloneNode(v)])) };
}

export function splitPath(p: string): string[] { return p.split('/').filter((s) => s.length > 0); }

/** Resolve `p` against `cwd` (both strings), folding `.` and `..`. Returns name parts. */
export function resolve(cwd: string, p: string): string[] {
  const parts = p.startsWith('/') ? [] : splitPath(cwd);
  for (const s of splitPath(p)) {
    if (s === '.') continue;
    if (s === '..') parts.pop();
    else parts.push(s);
  }
  return parts;
}

export const toPath = (parts: string[]) => `/${parts.join('/')}`;
export const basename = (p: string) => { const s = splitPath(p); return s.length ? s[s.length - 1] : '/'; };

/** Is `inner` the same as or inside `outer`? */
export function isWithin(inner: string[], outer: string[]): boolean {
  return outer.length <= inner.length && outer.every((s, i) => inner[i] === s);
}

export function countFiles(n: FsNode): number {
  if (n.kind === 'file') return 1;
  let c = 0; for (const ch of n.children.values()) c += countFiles(ch); return c;
}

/** `ls -l` permission string: drwxr-xr-x, with s/S and t/T for the special bits. */
export function modeString(n: FsNode): string {
  const m = n.mode;
  const t = (bit: number, ch: string) => (m & bit ? ch : '-');
  const sp = (x: number, special: number, lo: string, hi: string) => (m & special ? (m & x ? lo : hi) : (m & x ? 'x' : '-'));
  return (n.kind === 'dir' ? 'd' : '-')
    + t(0o400, 'r') + t(0o200, 'w') + sp(0o100, 0o4000, 's', 'S')
    + t(0o040, 'r') + t(0o020, 'w') + sp(0o010, 0o2000, 's', 'S')
    + t(0o004, 'r') + t(0o002, 'w') + sp(0o001, 0o1000, 't', 'T');
}

/** Size in bytes as `ls -l` shows it (a directory is one 4096-byte block). */
export const size = (n: FsNode) => (n.kind === 'dir' ? 4096 : new TextEncoder().encode(n.content).length);
