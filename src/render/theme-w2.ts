// World 2's island theme. Placeholder: World 1's look until this world's own theme is built.
import { THEME_W1 } from './theme-w1.ts';
import type { TownTheme } from './theme.ts';

export const THEME_W2: TownTheme = { ...THEME_W1, id: 'w2', seed: 20261215 + 2 };
