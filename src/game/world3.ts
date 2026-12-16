// World 3, "Permission Peak". Placeholder with one level until the world is built.
import { challengeMaker, type Level, type WorldDef } from './types.ts';

export const MAN: Record<string, string> = { chmod: 'chmod - change file mode bits' };
const ch = challengeMaker(MAN);

const LEVEL1: Level = {
  id: 'w3-l1', name: 'First Steps', subtitle: 'Placeholder', seconds: 10,
  fs: { '/home/op/deploy.sh': 'echo deployed\n' }, cwd: '/home/op',
  pickups: [],
  enemies: [
    { kind: 'placeholder', name: 'Placeholder', blurb: 'Placeholder.', rounds: [[ch({ id: 'w3-first', tier: 1, prompt: 'Type: chmod +x deploy.sh', answers: ["chmod +x deploy.sh", "chmod +x deploy.sh", "chmod +x deploy.sh"], goal: { output: 'none' }, pattern: 'chmod', explain: 'Placeholder.' })]] },
  ],
};

export const WORLD3: WorldDef = {
  n: 3, id: 'w3', name: "Permission Peak", skill: 'permissions: ls -l, chmod, chown, sudo',
  tagline: 'Read the rwx code and decide who may do what.',
  levels: [LEVEL1], man: MAN,
  clear: { title: '0. Placeholder.', text: 'Placeholder.' },
  free: { hint: 'Try anything.', note: 'Placeholder.' },
};
