// World 2, "Pipe Works". Placeholder with one level until the world is built.
import { challengeMaker, type Level, type WorldDef } from './types.ts';

export const MAN: Record<string, string> = { grep: 'grep - print lines that match patterns' };
const ch = challengeMaker(MAN);

const LEVEL1: Level = {
  id: 'w2-l1', name: 'First Steps', subtitle: 'Placeholder', seconds: 10,
  fs: { '/home/op/app.log': 'INFO ok\nERROR disk\n' }, cwd: '/home/op',
  pickups: [],
  enemies: [
    { kind: 'placeholder', name: 'Placeholder', blurb: 'Placeholder.', rounds: [[ch({ id: 'w2-first', tier: 1, prompt: 'Type: grep ERROR app.log', answers: ["grep ERROR app.log", "grep ERROR app.log", "grep ERROR app.log"], goal: { output: 'text', match: 'exact' }, pattern: 'grep', explain: 'Placeholder.' })]] },
  ],
};

export const WORLD2: WorldDef = {
  n: 2, id: 'w2', name: "Pipe Works", skill: 'pipes and text: |, >, grep, sort, uniq, wc, head, tail, cut',
  tagline: 'Send text through pipes and pick out what matters.',
  levels: [LEVEL1], man: MAN,
  clear: { title: '0. Placeholder.', text: 'Placeholder.' },
  free: { hint: 'Try anything.', note: 'Placeholder.' },
};
