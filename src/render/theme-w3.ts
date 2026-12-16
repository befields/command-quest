// World 3's island theme. Placeholder: World 1's look until this world's own theme is built.
import { THEME_W1 } from './theme-w1.ts';
import type { TownTheme } from './theme.ts';

export const THEME_W3: TownTheme = { ...THEME_W1, id: 'w3', seed: 20261215 + 3 };
