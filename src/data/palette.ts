/**
 * The accent themes the design system ships. Ink is its default, so it is the
 * one that sets no `data-accent` attribute.
 */
export const themes = {
  ink: 'Ink',
  kopi: 'Kopi',
  sambal: 'Sambal',
  jett: 'Jett',
} as const;

export type ThemeName = keyof typeof themes;

export const themeNames = Object.keys(themes) as ThemeName[];
export const DEFAULT_THEME: ThemeName = 'ink';
