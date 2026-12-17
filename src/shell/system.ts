// World 5's pretend machine: systemd services and RPM packages, as state the judge can compare.
// systemctl (start, stop, restart, reload, enable, disable, --now, status, is-active, is-enabled,
// is-failed, list-units, daemon-reload), dnf (install, remove, list, info, search) and rpm -q.
// Changing services or packages needs root, as on a real Fedora or RHEL machine.
// Two distributions: Fedora (dnf5, the general edition) and RHEL 10 (DNF 4, the Red Hat edition). They
// differ only in package versions and repositories and in what dnf prints; systemctl and rpm are the same.
import type { Shell, CmdFn } from './shell.ts';
import { parseOptions, SPECS } from './options.ts';
import type { DirNode } from './fs.ts';

export type SvcState = 'active' | 'inactive' | 'failed';
export interface Svc { name: string; desc: string; active: SvcState; enabled: boolean; preset: 'enabled' | 'disabled' }
export interface Pkg { name: string; version: string; arch: string; repo: string; summary: string; services?: string[]; files?: Record<string, string | null>;
  /** RHEL 10: [version, repository]. Made-up versions like the Fedora ones, real repository names. */
  el: [string, string] }

export type Distro = 'fedora' | 'rhel';
// The Red Hat edition's build sets __EDITION__ (vite define); unit tests run without it and get Fedora.
let DISTRO: Distro = typeof __EDITION__ !== 'undefined' && __EDITION__ === 'redhat' ? 'rhel' : 'fedora';
export const distro = (): Distro => DISTRO;
export const isRhel = () => DISTRO === 'rhel';
/** Tests switch distributions; the game never does. */
export function setDistro(d: Distro) { DISTRO = d; }
const BASEOS = 'rhel-10-for-x86_64-baseos-rpms', APPSTREAM = 'rhel-10-for-x86_64-appstream-rpms';
/** The version and repository on the current distribution. */
const ver = (p: Pkg) => (isRhel() ? p.el[0] : p.version);
const repoOf = (p: Pkg) => (isRhel() ? p.el[1] : p.repo);
export interface SystemSpec {
  /** packages installed on top of the base system */
  installed?: string[];
  /** service states that differ from the defaults (a service exists only if its package is installed) */
  services?: { name: string; active?: SvcState; enabled?: boolean }[];
}

/** The pretend repository. Versions are made up for the game; descriptions follow the real unit files. */
export const REPO: Pkg[] = [
  { name: 'bash', version: '5.3.15-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'The GNU Bourne Again shell', el: ['5.2.26-6.el10', BASEOS] },
  { name: 'coreutils', version: '9.11-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'A set of basic GNU tools commonly used in shell scripts', el: ['9.5-6.el10', BASEOS] },
  { name: 'systemd', version: '258.2-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'System and Service Manager', el: ['257-9.el10', BASEOS] },
  { name: 'openssh-server', version: '10.0p1-3.fc45', arch: 'x86_64', repo: 'fedora', summary: 'An open source SSH server daemon', services: ['sshd'], el: ['9.9p1-7.el10', BASEOS] },
  { name: 'chrony', version: '4.7-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'An NTP client/server', services: ['chronyd'], el: ['4.6.1-1.el10', BASEOS] },
  { name: 'cronie', version: '1.7.2-3.fc45', arch: 'x86_64', repo: 'fedora', summary: 'Cron daemon for executing programs at set times', services: ['crond'], el: ['1.7.0-9.el10', BASEOS] },
  { name: 'httpd', version: '2.4.65-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'Apache HTTP Server', services: ['httpd'], files: { '/etc/httpd/conf/httpd.conf': 'ServerRoot "/etc/httpd"\nListen 80\nDocumentRoot "/var/www/html"\n', '/var/www/html': null }, el: ['2.4.63-1.el10', APPSTREAM] },
  { name: 'nginx', version: '1.28.0-2.fc45', arch: 'x86_64', repo: 'fedora', summary: 'A high performance web server and reverse proxy server', services: ['nginx'], files: { '/etc/nginx/nginx.conf': 'user nginx;\nworker_processes auto;\nhttp {\n    server { listen 80; root /usr/share/nginx/html; }\n}\n', '/usr/share/nginx/html/index.html': '<h1>Welcome to nginx!</h1>\n' }, el: ['1.26.3-1.el10', APPSTREAM] },
  { name: 'mariadb-server', version: '10.11.13-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'The MariaDB server and related files', services: ['mariadb'], files: { '/etc/my.cnf.d/mariadb-server.cnf': '[mysqld]\ndatadir=/var/lib/mysql\n' }, el: ['10.11.11-1.el10', APPSTREAM] },
  { name: 'firewalld', version: '2.3.1-1.fc45', arch: 'noarch', repo: 'fedora', summary: 'A firewall daemon with D-Bus interface providing a dynamic firewall', services: ['firewalld'], el: ['2.3.0-1.el10', BASEOS] },
  { name: 'tmux', version: '3.5a-4.fc45', arch: 'x86_64', repo: 'fedora', summary: 'A terminal multiplexer', el: ['3.4-3.el10', BASEOS] },
  { name: 'htop', version: '3.4.1-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'Interactive process viewer', el: ['3.3.0-5.el10_0', 'epel'] },
  { name: 'git', version: '2.51.0-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'Fast Version Control System', el: ['2.47.1-1.el10', APPSTREAM] },
  { name: 'vim-enhanced', version: '9.1.1623-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'A version of the VIM editor which includes recent enhancements', el: ['9.1.083-5.el10', APPSTREAM] },
  { name: 'tree', version: '2.2.1-2.fc45', arch: 'x86_64', repo: 'fedora', summary: 'File system tree viewer', el: ['2.1.0-8.el10', BASEOS] },
  { name: 'jq', version: '1.8.1-1.fc45', arch: 'x86_64', repo: 'fedora', summary: 'Command-line JSON processor', el: ['1.7.1-8.el10', APPSTREAM] },
  { name: 'cowsay', version: '3.8.4-3.fc45', arch: 'noarch', repo: 'fedora', summary: 'Configurable speaking/thinking cow', el: ['3.8.4-3.el10_2', 'epel'] },
];
const UNITS: Record<string, { desc: string; preset: 'enabled' | 'disabled' }> = {
  sshd: { desc: 'OpenSSH server daemon', preset: 'enabled' },
  chronyd: { desc: 'NTP client/server', preset: 'enabled' },
  crond: { desc: 'Command Scheduler', preset: 'enabled' },
  httpd: { desc: 'The Apache HTTP Server', preset: 'disabled' },
  nginx: { desc: 'The nginx HTTP and reverse proxy server', preset: 'disabled' },
  mariadb: { desc: 'MariaDB 10.11 database server', preset: 'disabled' },
  firewalld: { desc: 'firewalld - dynamic firewall daemon', preset: 'enabled' },
};
const BASE = ['bash', 'coreutils', 'systemd', 'openssh-server', 'chrony', 'cronie'];

export class System {
  services = new Map<string, Svc>();
  installed = new Set<string>();

  static from(spec?: SystemSpec): System {
    const s = new System();
    for (const name of [...BASE, ...(spec?.installed ?? [])]) {
      s.installed.add(name);
      for (const svc of pkg(name)?.services ?? []) s.services.set(svc, newSvc(svc, BASE.includes(name)));
    }
    for (const o of spec?.services ?? []) {
      const svc = s.services.get(o.name);
      if (!svc) throw new Error(`spec: service ${o.name} has no installed package`);
      if (o.active) svc.active = o.active;
      if (o.enabled !== undefined) svc.enabled = o.enabled;
    }
    return s;
  }

  clone(): System {
    const s = new System();
    for (const [k, v] of this.services) s.services.set(k, { ...v });
    s.installed = new Set(this.installed);
    return s;
  }

  snapshot(): string[] {
    return [
      ...[...this.services.values()].sort((a, b) => (a.name < b.name ? -1 : 1)).map((v) => `service ${v.name}\t${v.active} ${v.enabled ? 'enabled' : 'disabled'}`),
      ...[...this.installed].sort().map((p) => `package ${p}`),
    ];
  }
}

/** a package by name, or name.arch (jq.x86_64) */
const pkg = (name: string) => REPO.find((p) => p.name === name || `${p.name}.${p.arch}` === name);
function newSvc(name: string, running: boolean): Svc {
  const u = UNITS[name] ?? { desc: name, preset: 'disabled' as const };
  return { name, desc: u.desc, active: running ? 'active' : 'inactive', enabled: running, preset: u.preset };
}
const nevra = (p: Pkg) => `${p.name}-${ver(p)}.${p.arch}`;
const unitName = (u: string) => u.replace(/\.service$/, '');

// ------------------------------------------------------------------ systemctl
const CHANGE = ['start', 'stop', 'restart', 'reload', 'enable', 'disable', 'daemon-reload', 'try-restart', 'reload-or-restart'];
const systemctl: CmdFn = (sh, args) => {
  const { flags, values, operands } = parseOptions('systemctl', args, SPECS.systemctl);
  const verb = operands.shift() ?? 'list-units';
  const units = operands.map(unitName);
  const sys = sh.sys;
  if (CHANGE.includes(verb) && sh.euser !== 'root') {
    const what = verb === 'enable' || verb === 'disable' ? `${verb} unit` : `${verb} ${units[0] ?? ''}.service`;
    sh.err(`Failed to ${verb === 'daemon-reload' ? 'reload daemon' : what}: Interactive authentication required.`);
    sh.err('command-quest: changing a service needs root. In a terminal, polkit may ask for an admin password instead; in a script it fails like this. Put sudo in front.');
    return verb === 'daemon-reload' ? 1 : 1;
  }
  const needUnit = () => { if (!units.length) { sh.err(`Too few arguments.`); return false; } return true; };
  switch (verb) {
    case 'daemon-reload': return 0;
    case 'start': case 'stop': case 'restart': case 'reload': case 'try-restart': case 'reload-or-restart': {
      if (!needUnit()) return 1;
      for (const u of units) {
        const svc = sys.services.get(u);
        if (!svc) { sh.err(`Failed to ${verb} ${u}.service: Unit ${u}.service not found.`); return 5; }
        if (verb === 'stop') svc.active = 'inactive';
        else if (verb === 'reload') { if (svc.active !== 'active') { sh.err(`Job for ${u}.service failed.`); sh.err(`See "systemctl status ${u}.service" and "journalctl -xeu ${u}.service" for details.`); return 1; } }
        else if (verb === 'try-restart') { if (svc.active === 'active') svc.active = 'active'; }
        else svc.active = 'active';
      }
      return 0;
    }
    case 'enable': case 'disable': {
      if (!needUnit()) return 1;
      for (const u of units) {
        const svc = sys.services.get(u);
        if (!svc) { sh.err(`Failed to ${verb} unit: Unit ${u}.service does not exist`); return 1; }
        const link = `/etc/systemd/system/multi-user.target.wants/${u}.service`;
        if (verb === 'enable' && !svc.enabled) sh.err(`Created symlink '${link}' → '/usr/lib/systemd/system/${u}.service'.`);
        if (verb === 'disable' && svc.enabled) sh.err(`Removed '${link}'.`);
        svc.enabled = verb === 'enable';
        if (flags.has('now')) svc.active = verb === 'enable' ? 'active' : 'inactive';
      }
      return 0;
    }
    case 'status': {
      if (!units.length) { sh.err('command-quest: name a service, like systemctl status sshd.'); return 1; }
      let code = 0;
      units.forEach((u, i) => {
        const svc = sys.services.get(u);
        sh.effects.push({ kind: 'query', what: 'service', name: u });
        if (!svc) { sh.err(`Unit ${u}.service could not be found.`); code = 4; return; }
        if (i) sh.say('');
        const dot = svc.active === 'active' ? '●' : svc.active === 'failed' ? '×' : '○';
        sh.say(`${dot} ${u}.service - ${svc.desc}`);
        sh.say(`     Loaded: loaded (/usr/lib/systemd/system/${u}.service; ${svc.enabled ? 'enabled' : 'disabled'}; preset: ${svc.preset})`);
        sh.say(`     Active: ${svc.active === 'active' ? 'active (running) since Tue 2026-12-15 16:20:07 CST; 4min 12s ago' : svc.active === 'failed' ? 'failed (Result: exit-code) since Tue 2026-12-15 16:18:41 CST; 5min ago' : 'inactive (dead)'}`);
        if (svc.active === 'active') sh.say(`   Main PID: ${1000 + u.length * 37} (${u})`);
        if (svc.active !== 'active' && code === 0) code = 3;
      });
      return code;
    }
    case 'is-active': case 'is-failed': case 'is-enabled': {
      if (!needUnit()) return 1;
      let ok = true;
      for (const u of units) {
        const svc = sys.services.get(u);
        sh.effects.push({ kind: 'query', what: 'service', name: u });
        if (verb === 'is-enabled') {
          if (!svc) { sh.err(`Failed to get unit file state for ${u}.service: No such file or directory`); return 1; }
          if (!flags.has('quiet')) sh.say(svc.enabled ? 'enabled' : 'disabled');
          ok = ok && svc.enabled;
        } else {
          const st = svc?.active ?? 'inactive';
          if (!flags.has('quiet')) sh.say(st);
          ok = ok && (verb === 'is-active' ? st === 'active' : st === 'failed');
        }
      }
      return ok ? 0 : verb === 'is-enabled' ? 1 : verb === 'is-failed' ? 1 : 3;
    }
    case 'list-units': case 'list-unit-files': {
      if (flags.has('type') && values.type !== 'service') { sh.say('0 loaded units listed.'); return 0; }
      const state = flags.has('failed') ? 'failed' : flags.has('state') ? values.state : null;
      const rows = [...sys.services.values()].sort((a, b) => (a.name < b.name ? -1 : 1)).filter((s) => {
        if (verb === 'list-unit-files') return true;
        if (!state) return flags.has('all') || s.active !== 'inactive';
        return state === 'running' ? s.active === 'active' : state === s.active;
      });
      if (verb === 'list-unit-files') {
        sh.say('UNIT FILE         STATE    PRESET');
        for (const s of rows) sh.say(`${`${s.name}.service`.padEnd(17)} ${(s.enabled ? 'enabled' : 'disabled').padEnd(8)} ${s.preset}`);
        sh.say(''); sh.say(`${rows.length} unit files listed.`); return 0;
      }
      sh.say('  UNIT               LOAD   ACTIVE   SUB     DESCRIPTION');
      for (const s of rows) sh.say(`${s.active === 'failed' ? '●' : ' '} ${`${s.name}.service`.padEnd(18)} loaded ${s.active.padEnd(8)} ${(s.active === 'active' ? 'running' : s.active === 'failed' ? 'failed' : 'dead').padEnd(7)} ${s.desc}`);
      sh.say(''); sh.say(`${rows.length} loaded units listed.`);
      return 0;
    }
    default:
      sh.err(`Unknown command verb '${verb}'.`); return 1;
  }
};

// ------------------------------------------------------------------ dnf and rpm
const NEED_ROOT = 'The requested operation requires superuser privileges. Please log in as a user with elevated rights, or use the "--assumeno" or "--downloadonly" options to run the command without modifying the system state.';
function addFiles(sh: Shell, p: Pkg) {
  for (const [path, content] of Object.entries(p.files ?? {})) {
    const parts = sh.abs(path);
    let d: DirNode = sh.fs.root;
    const upto = content === null ? parts.length : parts.length - 1;
    for (let i = 0; i < upto; i++) {
      let n = d.children.get(parts[i]);
      if (!n) { n = { kind: 'dir', children: new Map(), mode: 0o755, owner: 'root', group: 'root', mtime: sh.fs.tick() }; d.children.set(parts[i], n); }
      if (n.kind !== 'dir') return;
      d = n;
    }
    if (content !== null) d.children.set(parts[parts.length - 1], { kind: 'file', content, mode: 0o644, owner: 'root', group: 'root', mtime: sh.fs.tick() });
  }
}
function removeFiles(sh: Shell, p: Pkg) {
  for (const [path, content] of Object.entries(p.files ?? {})) {
    const parts = sh.abs(path);
    const par = sh.fs.get(parts.slice(0, -1));
    if (par && par.kind === 'dir' && content !== null) par.children.delete(parts[parts.length - 1]);
  }
}
const row = (p: Pkg, repo: string) => `${`${p.name}.${p.arch}`.padEnd(24)} ${ver(p).padEnd(18)} ${repo}`;

// ------------------------------------------------------------------ dnf on RHEL 10 (DNF 4)
// The messages and layout follow DNF 4 as run on UBI 9 (dnf 4.14) and RHEL 10's DNF 4 documentation;
// see docs/facts-w5.md. Shortened: no download or transaction progress lines, made-up sizes.
const NEED_ROOT_4 = 'Error: This command has to be run with superuser privileges (under the root user on most systems).';
const RULE = '='.repeat(80);
const LAST_CHECK = 'Last metadata expiration check: 0:41:07 ago on Tue 15 Dec 2026 04:08:00 PM CST.';
const size = (p: Pkg) => `${(p.name.length * 37) % 900 + 60} k`;
const plural = (n: number) => `${n} Package${n === 1 ? '' : 's'}`;
function banner(title: string) { const pad = Math.max(2, 80 - title.length - 2); const l = Math.floor(pad / 2); return `${'='.repeat(l)} ${title} ${'='.repeat(pad - l)}`; }
const row4 = (p: Pkg, repo: string) => `${`${p.name}.${p.arch}`.padEnd(24)} ${ver(p).padEnd(24)} ${repo}`;

const dnf4: CmdFn = (sh, args) => {
  const { flags, operands } = parseOptions('dnf', args, SPECS.dnf);
  const verb = operands.shift();
  const sys = sh.sys;
  const quiet = flags.has('quiet');
  if (!verb) { sh.say('usage: dnf [options] COMMAND'); sh.say(''); sh.say('command-quest: name a command, like dnf search, dnf info or dnf install.'); return 0; }
  const v = verb === 'rm' || verb === 'erase' ? 'remove' : verb;
  if ((v === 'install' || v === 'remove' || v === 'reinstall' || v === 'upgrade') && sh.euser !== 'root') { sh.err(NEED_ROOT_4); return 1; }
  switch (v) {
    case 'install': case 'remove': {
      if (!operands.length) { sh.err(`Error: Need to pass a list of pkgs to ${v}`); return 1; }
      const todo: Pkg[] = [];
      let missing = false;
      for (const spec of operands) {
        const p = pkg(spec);
        const name = p ? p.name : spec;
        if (v === 'install') {
          if (!p) { sh.say(`No match for argument: ${spec}`); missing = true; continue; }
          if (sys.installed.has(name)) { sh.say(`Package ${nevra(p)} is already installed.`); continue; }
        } else if (!p || !sys.installed.has(name)) { sh.say(`No match for argument: ${spec}`); continue; }
        todo.push(p!);
      }
      if (missing) { sh.err(`Error: Unable to find a match: ${operands.filter((o) => !pkg(o)).join(' ')}`); return 1; }
      if (v === 'remove' && todo.length < operands.length && !todo.length) sh.say('No packages marked for removal.');
      if (!quiet && v === 'install') sh.say(LAST_CHECK);
      sh.say('Dependencies resolved.');
      if (!todo.length) { sh.say('Nothing to do.'); sh.say('Complete!'); return 0; }
      if (!quiet) {
        sh.say(RULE);
        sh.say(` ${'Package'.padEnd(16)} ${'Arch'.padEnd(9)} ${'Version'.padEnd(18)} ${'Repository'.padEnd(34)} Size`);
        sh.say(RULE);
        sh.say(v === 'install' ? 'Installing:' : 'Removing:');
        for (const p of todo) sh.say(` ${p.name.padEnd(16)} ${p.arch.padEnd(9)} ${ver(p).padEnd(18)} ${(v === 'install' ? repoOf(p) : `@${repoOf(p)}`).padEnd(34)} ${size(p)}`);
        sh.say(''); sh.say('Transaction Summary'); sh.say(RULE);
        sh.say(`${v === 'install' ? 'Install' : 'Remove'}  ${plural(todo.length)}`); sh.say('');
        if (!flags.has('yes')) sh.say('Is this ok [y/N]: y   (Command Quest answers yes for you; scripts add -y)');
      }
      for (const p of todo) {
        if (v === 'install') {
          sys.installed.add(p.name);
          for (const s of p.services ?? []) if (!sys.services.has(s)) sys.services.set(s, newSvc(s, false));
          addFiles(sh, p);
        } else {
          sys.installed.delete(p.name);
          for (const s of p.services ?? []) sys.services.delete(s);
          removeFiles(sh, p);
        }
      }
      if (!quiet) { sh.say(''); sh.say(v === 'install' ? 'Installed:' : 'Removed:'); for (const p of todo) sh.say(`  ${nevra(p)}`); sh.say(''); }
      sh.say('Complete!');
      return 0;
    }
    case 'list': {
      // DNF 4 takes the filter as a word (dnf list installed) or as an option (dnf list --installed)
      let filter = flags.has('installed') ? 'installed' : 'all';
      if (['installed', 'available', 'all'].includes(operands[0] ?? '')) filter = operands.shift()!;
      const glob = (o: string) => new RegExp(`^${o.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
      const hit = (o: string, p: Pkg) => glob(o).test(p.name) || glob(o).test(`${p.name}.${p.arch}`);
      const want = (p: Pkg) => !operands.length || operands.some((o) => hit(o, p));
      for (const name of operands) if (!name.includes('*')) sh.effects.push({ kind: 'query', what: 'package', name });
      const inst = filter === 'available' ? [] : REPO.filter((p) => sys.installed.has(p.name) && want(p));
      const av = filter === 'installed' ? [] : REPO.filter((p) => !sys.installed.has(p.name) && want(p));
      if (!inst.length && !av.length) { sh.err('Error: No matching Packages to list'); return 1; }
      if (inst.length) { sh.say('Installed Packages'); for (const p of inst) sh.say(row4(p, `@${repoOf(p)}`)); }
      if (av.length) { sh.say('Available Packages'); for (const p of av) sh.say(row4(p, repoOf(p))); }
      return 0;
    }
    case 'info': {
      if (!operands.length) { sh.err('Error: No matching Packages to list'); return 1; }
      let found = false;
      for (let name of operands) {
        const p = pkg(name);
        if (p) name = p.name;
        sh.effects.push({ kind: 'query', what: 'package', name });
        if (!p) continue;
        found = true;
        const on = sys.installed.has(name);
        sh.say(on ? 'Installed Packages' : 'Available Packages');
        const [vv, rel] = ver(p).split('-');
        const rows: [string, string][] = [['Name', p.name], ['Version', vv], ['Release', rel], ['Architecture', p.arch], ['Size', size(p)], ['Source', `${p.name}-${ver(p)}.src.rpm`], ['Repository', on ? '@System' : repoOf(p)]];
        if (on) rows.push(['From repo', repoOf(p)]);
        rows.push(['Summary', p.summary]);
        for (const [k, val] of rows) sh.say(`${k.padEnd(12)} : ${val}`);
        sh.say('');
      }
      if (!found) { sh.err('Error: No matching Packages to list'); return 1; }
      return 0;
    }
    case 'search': {
      if (!operands.length) { sh.err('Error: Need an item to search'); return 1; }
      // dnf(8): keys are matched in names and summaries, case-insensitive; by default every key must match
      const t = operands.map((o) => o.toLowerCase());
      const hits = REPO.filter((p) => t.every((o) => p.name.includes(o) || p.summary.toLowerCase().includes(o)));
      if (!quiet) sh.say(LAST_CHECK);
      if (!hits.length) { sh.say('No matches found.'); return 0; }
      const line = (p: Pkg) => `${p.name}.${p.arch} : ${p.summary}`;
      if (t.length === 1) {
        const exact = hits.filter((p) => p.name === t[0]), named = hits.filter((p) => p.name !== t[0] && p.name.includes(t[0])), summ = hits.filter((p) => !p.name.includes(t[0]));
        if (exact.length) { sh.say(banner(`Name Exactly Matched: ${t[0]}`)); exact.forEach((p) => sh.say(line(p))); }
        if (named.length) { sh.say(banner(`Name Matched: ${t[0]}`)); named.forEach((p) => sh.say(line(p))); }
        if (summ.length) { sh.say(banner(`Summary Matched: ${t[0]}`)); summ.forEach((p) => sh.say(line(p))); }
      } else { sh.say(banner(`Name & Summary Matched: ${t.join(", ")}`)); hits.forEach((p) => sh.say(line(p))); }
      return 0;
    }
    default:
      sh.err(`No such command: ${verb}. Please use /usr/bin/dnf --help`);
      sh.err(`It could be a DNF plugin command, try: "dnf install 'dnf-command(${verb})'"`);
      return 1;
  }
};

const dnf: CmdFn = (sh, args) => {
  if (isRhel()) return dnf4(sh, args);
  const { flags, operands } = parseOptions('dnf', args, SPECS.dnf);
  const verb = operands.shift();
  const sys = sh.sys;
  if (!verb) { sh.err('Missing command. Add "--help" for more information about the arguments.'); return 2; }
  const v = verb === 'rm' ? 'remove' : verb; // dnf5's only alias for remove is rm; erase is gone
  if ((v === 'install' || v === 'remove' || v === 'reinstall' || v === 'upgrade') && sh.euser !== 'root') { sh.err(NEED_ROOT); return 1; }
  switch (v) {
    case 'install': case 'remove': {
      if (!operands.length) { sh.err(`Missing positional argument "package_specs" for command "${v}"`); return 2; }
      const todo: Pkg[] = [];
      for (const spec of operands) {
        const p = pkg(spec);
        const name = p ? p.name : spec;
        if (v === 'install') {
          if (!p) { sh.err('Failed to resolve the transaction:'); sh.err(`No match for argument: ${name}`); return 1; }
          if (sys.installed.has(name)) { sh.say(`Package "${nevra(p)}" is already installed.`); continue; }
        } else if (!p || !sys.installed.has(name)) { sh.err('Failed to resolve the transaction:'); sh.err(`No packages to remove for argument: ${name}`); return 1; }
        todo.push(p!);
      }
      if (!todo.length) { sh.say(''); sh.say('Nothing to do.'); return 0; }
      if (!flags.has('quiet')) { sh.say('Updating and loading repositories:'); sh.say('Repositories loaded.'); }
      sh.say(`${v === 'install' ? 'Installing' : 'Removing'}:`);
      for (const p of todo) sh.say(` ${row(p, v === 'install' ? repoOf(p) : '@System')}`);
      if (!flags.has('yes')) sh.say('Is this ok [y/N]: y   (Command Quest answers yes for you; scripts add -y)');
      for (const p of todo) {
        if (v === 'install') {
          sys.installed.add(p.name);
          for (const s of p.services ?? []) if (!sys.services.has(s)) sys.services.set(s, newSvc(s, false));
          addFiles(sh, p);
        } else {
          sys.installed.delete(p.name);
          for (const s of p.services ?? []) sys.services.delete(s);
          removeFiles(sh, p);
        }
      }
      sh.say('Complete!');
      return 0;
    }
    case 'list': {
      // dnf5: filters are options (--installed); every positional word is a package pattern, so
      // dnf4's `dnf list installed` looks for a package called "installed"
      const installedOnly = flags.has('installed');
      const avail = !installedOnly;
      const glob = (o: string) => new RegExp(`^${o.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
      const hit = (o: string, p: Pkg) => glob(o).test(p.name) || glob(o).test(`${p.name}.${p.arch}`);
      const want = (p: Pkg) => !operands.length || operands.some((o) => hit(o, p));
      const inst = REPO.filter((p) => sys.installed.has(p.name) && want(p));
      const av = REPO.filter((p) => !sys.installed.has(p.name) && want(p));
      for (const name of operands) if (!name.includes('*')) sh.effects.push({ kind: 'query', what: 'package', name });
      if (!inst.length && (installedOnly || !av.length)) { sh.err('No matches found.'); return 1; }
      for (const o of operands) if (!REPO.some((p) => hit(o, p) && (!installedOnly || sys.installed.has(p.name)))) sh.err(`No matches found for "${o}".`);
      if (inst.length) { sh.say('Installed packages'); for (const p of inst) sh.say(row(p, repoOf(p))); }
      if (avail && av.length && !installedOnly) { if (inst.length) sh.say(''); sh.say('Available packages'); for (const p of av) sh.say(row(p, repoOf(p))); }
      return 0;
    }
    case 'info': {
      if (!operands.length) { sh.err('Missing positional argument "package_specs" for command "info"'); return 2; }
      let found = false;
      for (let name of operands) {
        const p = pkg(name);
        if (p) name = p.name;
        sh.effects.push({ kind: 'query', what: 'package', name });
        if (!p) continue;
        found = true;
        sh.say(sys.installed.has(name) ? 'Installed packages' : 'Available packages');
        const [vv, rel] = ver(p).split('-');
        for (const [k, val] of [['Name', p.name], ['Version', vv], ['Release', rel], ['Architecture', p.arch], ['Repository', sys.installed.has(name) ? '@System' : repoOf(p)], ['Summary', p.summary]]) sh.say(`${k.padEnd(16)}: ${val}`);
      }
      if (!found) { sh.err('No matching packages to list'); return 1; }
      return 0;
    }
    case 'search': {
      if (!operands.length) { sh.err('Missing positional argument "patterns" for command "search"'); return 2; }
      // dnf5-search(8): every pattern must match (name or summary, case-insensitive)
      const hits = REPO.filter((p) => operands.every((o) => p.name.includes(o.toLowerCase()) || p.summary.toLowerCase().includes(o.toLowerCase())));
      if (!flags.has('quiet')) { sh.say('Updating and loading repositories:'); sh.say('Repositories loaded.'); }
      if (!hits.length) { sh.say('No matches found.'); return 1; }
      sh.say(' Matched fields: name, summary');
      for (const p of hits) sh.say(` ${`${p.name}.${p.arch}`}\t${p.summary}`);
      return 0;
    }
    default:
      sh.err(`Unknown argument "${verb}" for command "dnf5". Add "--help" for more information about the arguments.`); return 2;
  }
};

const rpm: CmdFn = (sh, args) => {
  const { flags, operands } = parseOptions('rpm', args, SPECS.rpm);
  if (!flags.has('query')) { sh.err('command-quest: Command Quest only knows rpm -q (query). Install with dnf.'); return 1; }
  const sys = sh.sys;
  if (flags.has('all')) { for (const p of REPO.filter((x) => sys.installed.has(x.name))) sh.say(nevra(p)); return 0; }
  if (!operands.length) { sh.err('rpm: no arguments given for query'); return 1; }
  let code = 0;
  for (const name of operands) {
    sh.effects.push({ kind: 'query', what: 'package', name });
    const p = pkg(name);
    if (!p || !sys.installed.has(name)) { sh.say(`package ${name} is not installed`); code = 1; continue; }
    if (flags.has('info')) { sh.say(`Name        : ${p.name}`); sh.say(`Version     : ${ver(p).split('-')[0]}`); sh.say(`Summary     : ${p.summary}`); }
    else if (flags.has('list')) for (const f of Object.keys(p.files ?? {})) sh.say(f);
    else sh.say(nevra(p));
  }
  return code;
};

export const SYSTEM_COMMANDS: Record<string, CmdFn> = { systemctl, dnf, rpm };
