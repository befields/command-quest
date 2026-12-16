// Every world's island theme, by world id.
import type { TownTheme } from './theme.ts';
import { THEME_W1 } from './theme-w1.ts';
import { THEME_W2 } from './theme-w2.ts';
import { THEME_W3 } from './theme-w3.ts';
import { THEME_W4 } from './theme-w4.ts';
import { THEME_W5 } from './theme-w5.ts';

export const THEMES: Record<string, TownTheme> = { w1: THEME_W1, w2: THEME_W2, w3: THEME_W3, w4: THEME_W4, w5: THEME_W5 };
