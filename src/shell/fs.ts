// A small in-memory Linux filesystem: directories, regular files, hidden (dot) names, a clock for
// modification times. No symlinks, no permissions beyond the mode bits shown by `ls -l`.

export interface FileNode { kind: 'file'; content: string; mtime: number }
export interface DirNode { kind: 'dir'; children: Map<string, FsNode>; mtime: number }
export type FsNode = FileNode | DirNode;

/** A spec for building a filesystem: path → file content, or null for a directory. Order sets mtimes. */
export type FsSpec = Record<string, string | null>;

export class Fs {
  root: DirNode;
  clock: number;

  constructor(root?: DirNode, clock = 1000) {
    this.root = root ?? { kind: 'dir', children: new Map(), mtime: 0 };
    this.clock = clock;
  }

  static from(spec: FsSpec): Fs {
    const fs = new Fs();
    for (const [p, content] of Object.entries(spec)) {
      const parts = splitPath(p);
      if (content === null) fs.mkdirp(parts);
      else {
        const dir = fs.mkdirp(parts.slice(0, -1));
        dir.children.set(parts[parts.length - 1], { kind: 'file', content, mtime: fs.tick() });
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
      if (!next) { next = { kind: 'dir', children: new Map(), mtime: this.tick() }; d.children.set(name, next); }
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

  /** Every path in the tree with its kind and content, sorted: the basis for comparing two filesystems. */
  snapshot(): string[] {
    const out: string[] = [];
    const walk = (d: DirNode, prefix: string) => {
      for (const [name, n] of [...d.children].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
        const p = `${prefix}/${name}`;
        if (n.kind === 'dir') { out.push(`${p}/`); walk(n, p); } else out.push(`${p}\t${n.content}`);
      }
    };
    walk(this.root, '');
    return out;
  }
}

function cloneNode(n: FsNode): FsNode {
  if (n.kind === 'file') return { ...n };
  return { kind: 'dir', mtime: n.mtime, children: new Map([...n.children].map(([k, v]) => [k, cloneNode(v)])) };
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
