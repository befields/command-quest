// World 4, "Seeker's Woods". Placeholder with one level until the world is built.
import { challengeMaker, type Level, type WorldDef } from './types.ts';

export const MAN: Record<string, string> = { find: 'find - search for files in a directory hierarchy' };
const ch = challengeMaker(MAN);

const LEVEL1: Level = {
  id: 'w4-l1', name: 'First Steps', subtitle: 'Placeholder', seconds: 10,
  fs: { '/home/op/camp/trail.log': 'tracks\n' }, cwd: '/home/op',
  pickups: [],
  enemies: [
    { kind: 'placeholder', name: 'Placeholder', blurb: 'Placeholder.', rounds: [[ch({ id: 'w4-first', tier: 1, prompt: "Type: find . -name '*.log'", answers: ["find . -name '*.log'", "find . -name '*.log'", "find . -name '*.log'"], goal: { output: 'text', match: 'lines' }, pattern: 'find', explain: 'Placeholder.' })]] },
  ],
};

export const WORLD4: WorldDef = {
  n: 4, id: 'w4', name: "Seeker's Woods", skill: 'finding things: find, grep -r',
  tagline: 'Track down lost files and the lines inside them.',
  levels: [LEVEL1], man: MAN,
  clear: { title: '0. Placeholder.', text: 'Placeholder.' },
  free: { hint: 'Try anything.', note: 'Placeholder.' },
};
