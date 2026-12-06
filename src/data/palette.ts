/**
 * One source for the theme CSS, the map SVGs and the contrast report, so a
 * shade can never pass the check in the table and fail in the page.
 */

export const modes = {
  light: {
    bg: '#ffffff',
    surface: '#f8fafc',
    land: '#eef2f7',
    ink: '#0f172a',
    mid: '#334155',
    muted: '#5b6b80',
    line: '#f1f5f9',
    lineStrong: '#7e8da3',
    // The mousepad and dial outlines, and the coastline. Kept at the original
    // slate-300 on purpose: a drawn object's edge, not a control's. The dark
    // shade is picked to sit the same distance off its background.
    draw: '#cbd5e1',
    coast: '#cbd5e1',
    onAccent: '#ffffff',
  },
  dark: {
    bg: '#0b1220',
    surface: '#131d2e',
    land: '#1a2740',
    ink: '#e9eef7',
    mid: '#c3cedd',
    muted: '#9aa8ba',
    line: '#1e293b',
    lineStrong: '#59697f',
    draw: '#263449',
    coast: '#2b3a50',
    onAccent: '#0b1220',
  },
} as const;

export type ModeName = keyof typeof modes;

/**
 * accent: links, metrics, small text. strong: graphics (bob, dial, dots).
 * fill + onFill: the CTA pill and the switcher swatch.
 */
export const themes = {
  ink: {
    label: 'Ink',
    light: { accent: '#1d4ed8', strong: '#1d4ed8', fill: '#1d4ed8', onFill: '#ffffff' },
    dark: { accent: '#8fb6ff', strong: '#6f9dff', fill: '#8fb6ff', onFill: '#0b1220' },
  },
  kopi: {
    label: 'Kopi',
    light: { accent: '#8a4b1c', strong: '#9a5520', fill: '#7a4218', onFill: '#ffffff' },
    dark: { accent: '#e0ab76', strong: '#d49a5e', fill: '#e0ab76', onFill: '#0b1220' },
  },
  sambal: {
    label: 'Sambal',
    light: { accent: '#bb1f1f', strong: '#c62828', fill: '#a81b1b', onFill: '#ffffff' },
    dark: { accent: '#ff968c', strong: '#ff7f73', fill: '#ff968c', onFill: '#0b1220' },
  },
  jett: {
    label: 'Jett',
    light: { accent: '#0d6a6e', strong: '#0f7a7e', fill: '#0b5e62', onFill: '#ffffff' },
    dark: { accent: '#66d6d2', strong: '#4fc7c3', fill: '#66d6d2', onFill: '#0b1220' },
  },
} as const;

export type ThemeName = keyof typeof themes;

export const themeNames = Object.keys(themes) as ThemeName[];
export const modeNames = ['light', 'dark', 'system'] as const;
export type ModePref = (typeof modeNames)[number];

export const DEFAULT_THEME: ThemeName = 'ink';
export const GRID_ALPHA = { light: '6%', dark: '11%' } as const;
