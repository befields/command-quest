// World 4's island theme. Placeholder: World 1's look until this world's own theme is built.
import { THEME_W1 } from './theme-w1.ts';
import type { TownTheme } from './theme.ts';

export const THEME_W4: TownTheme = { ...THEME_W1, id: 'w4', seed: 20261215 + 4 };
