// The teaching end screen (a world cleared, a run ended, the Expert final): "You can now…", every
// miss with the right answer and why, the world's cheat sheet, and where to go next. Plain text only:
// the build bans web links, so documentation is named, not linked.
import { h, rich } from '../ui/dom.ts';
import { RED_HAT } from '../brand.ts';
import { WORLDS } from './worlds.ts';
import type { WorldDef } from './types.ts';

export interface RunKill { id: string; w: string; prompt: string; answer: string; explain: string; commands: string[] }
export interface RunMiss { id: string; w: string; prompt: string; typed: string; reason: string; right: string; explain: string; commands: string[]; count: number }
/** guided: the command forms the field guide has shown in this run */
export interface RunLog { kills: Map<string, RunKill>; misses: Map<string, RunMiss>; guided: Set<string> }
export const newRun = (): RunLog => ({ kills: new Map(), misses: new Map(), guided: new Set() });

const worldOf = (id: string) => WORLDS.find((w) => w.id === id) ?? WORLDS[0];
const goal = (p: string) => p.replace(/^Type:\s*(.*)$/, 'type `$1`').replace(/^bash:\s*/, '').replace(/^(\w+):\s*/, '');

/** Up to three "You can now…" lines for what this run touched (beaten or taught after a miss), the given world's first. */
export function canNow(run: RunLog, first: WorldDef | null = null): string[] {
  const used = new Map<string, Set<string>>();
  for (const x of [...run.kills.values(), ...run.misses.values()]) { const s = used.get(x.w) ?? new Set(); x.commands.forEach((c) => s.add(c)); used.set(x.w, s); }
  const out: string[] = [];
  for (const w of first ? [first, ...WORLDS.filter((x) => x !== first)] : WORLDS) {
    const cmds = used.get(w.id);
    if (!cmds) continue;
    for (const line of w.canNow) if (line.cmds.some((c) => cmds.has(c)) && out.length < 3) out.push(line.text);
  }
  return out;
}

/** Documentation to read next, by world, named in plain text. */
export function docsFor(w: WorldDef): string {
  switch (w.n) {
    case 1: return 'The GNU coreutils manual (gnu.org/software/coreutils/manual) and `help cd` in bash.';
    case 2: return 'The GNU grep manual (gnu.org/software/grep/manual) and the GNU coreutils manual for sort, uniq, wc, head, tail and cut.';
    case 3: return RED_HAT ? 'The GNU coreutils manual for chmod and chown, `man sudo`, and the RHEL 10 documentation at docs.redhat.com (Secure: sudo access controls).' : 'The GNU coreutils manual for chmod and chown, and `man sudo`.';
    case 4: return 'The GNU findutils manual (gnu.org/software/findutils/manual) and the GNU grep manual.';
    default: return RED_HAT
      ? 'docs.redhat.com, Red Hat Enterprise Linux 10, Administer: "Manage system services with systemctl" and "Install, upgrade, and remove packages". On a RHEL machine: `man systemctl`, `man dnf`.'
      : '`man systemctl`, `man rpm`, and the dnf5 manual at dnf5.readthedocs.io.';
  }
}

/** The next step after a world (or the final). */
export function nextStep(w: WorldDef | null): string {
  const next = w ? WORLDS[w.n] : undefined;
  const arcade = !w || w.n >= 5
    ? `Next in the arcade: Userland, where you find and fix a broken service${RED_HAT ? ' on RHEL' : ''} with systemd, the journal and rpm.`
    : 'Next in the arcade: $ exit 0, a 60-second rush naming the right command for a job.';
  return next ? `Next here: World ${next.n}, ${next.name} (${next.skill}). ${arcade}` : arcade;
}

const manFor = (cmd: string) => (cmd === 'cd' ? '`help cd`' : `\`man ${cmd}\``);

/** The teaching blocks: can-now lines, misses, optional cheat sheet, go deeper. */
export function teachBlocks(run: RunLog, o: { world: WorldDef | null; cheat?: boolean }): HTMLElement[] {
  const out: HTMLElement[] = [];
  const now = canNow(run, o.world);
  if (now.length) out.push(h('div', { class: 'teach', id: 'ez-cannow' }, h('h3', {}, 'You can now…'), h('ul', {}, ...now.map((t) => h('li', {}, t)))));
  const misses = [...run.misses.values()];
  if (misses.length) {
    out.push(h('div', { class: 'teach', id: 'ez-misses' }, h('h3', {}, misses.length === 1 ? 'The one you missed' : `The ${misses.length} you missed`),
      h('ul', { class: 'misses' }, ...misses.map((m) => h('li', {},
        h('b', {}, rich(goal(m.prompt))),
        h('div', {}, 'You typed ', h('code', {}, m.typed || '(nothing)'), `: ${m.reason}`),
        h('div', {}, 'Right: ', h('code', {}, m.right)),
        h('div', { class: 'muted' }, 'Why: ', rich(m.explain)))))));
  }
  if (o.cheat && o.world) {
    out.push(h('div', { class: 'teach cheat', id: 'ez-cheat' }, h('h3', {}, `Cheat sheet: ${o.world.name}`),
      h('dl', {}, ...o.world.cheat.flatMap(([form, what]) => [h('dt', {}, h('code', {}, form)), h('dd', {}, what)]))));
  }
  const missedCmds = [...new Set(misses.flatMap((m) => m.commands))].filter((c) => c !== 'sudo');
  const w = o.world ?? worldOf(misses[0]?.w ?? 'w5');
  // the world's own commands first (review rounds and the final bring others)
  const kills = [...run.kills.values()].sort((a, b) => Number(a.w !== w.id) - Number(b.w !== w.id));
  const cmds = (missedCmds.length ? missedCmds : [...new Set(kills.flatMap((k) => k.commands))].filter((c) => c !== 'sudo')).slice(0, 4);
  out.push(h('div', { class: 'teach', id: 'ez-next' }, h('h3', {}, 'Go deeper'),
    h('ul', {},
      cmds.length ? h('li', {}, 'On any Linux machine: ', ...cmds.flatMap((c, i) => [i ? ', ' : '', rich(manFor(c))]), '.') : null,
      h('li', {}, rich(docsFor(w))),
      h('li', {}, 'The Practice room has every challenge with no clock, and a free shell.'),
      h('li', {}, nextStep(o.world)))));
  return out;
}
