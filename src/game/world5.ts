// World 5, "Service Harbor". Placeholder with one level until the world is built.
import { challengeMaker, type Level, type WorldDef } from './types.ts';

export const MAN: Record<string, string> = { systemctl: 'systemctl - Control the systemd system and service manager' };
const ch = challengeMaker(MAN);

const LEVEL1: Level = {
  id: 'w5-l1', name: 'First Steps', subtitle: 'Placeholder', seconds: 10,
  fs: { '/home/op/README': 'harbor\n' }, cwd: '/home/op',
  pickups: [],
  enemies: [
    { kind: 'placeholder', name: 'Placeholder', blurb: 'Placeholder.', rounds: [[ch({ id: 'w5-first', tier: 1, prompt: 'Type: systemctl status sshd', answers: ["systemctl status sshd", "systemctl status sshd", "systemctl status sshd"], goal: { output: 'query' }, pattern: 'systemctl', explain: 'Placeholder.' })]] },
  ],
};

export const WORLD5: WorldDef = {
  n: 5, id: 'w5', name: "Service Harbor", skill: 'services and packages: systemctl, dnf',
  tagline: "Keep the harbor's services running and its software current.",
  levels: [LEVEL1], man: MAN,
  clear: { title: '0. Placeholder.', text: 'Placeholder.' },
  free: { hint: 'Try anything.', note: 'Placeholder.' },
};
