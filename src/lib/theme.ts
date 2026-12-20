// Стили оформления: 4 пресета × светлая/тёмная тема + пользовательские правки.

export type StyleKey = 'minimal' | 'techno' | 'classic' | 'soft';
export type Mode = 'light' | 'dark' | 'system';
export type Density = 'compact' | 'normal' | 'loose';
export type MarkKind = 'acute' | 'bar' | 'fill' | 'under';

export interface Colors {
  bg: string; panel: string; line: string; text: string; muted: string; acc: string; acc2: string;
}

export interface Tokens extends Colors {
  fontName: string; uiName: string; size: number; lh: number; ls: number;
  r: number; border: number; density: Density; mark: MarkKind;
}

export type CustomTokens = Partial<Tokens>;

interface Preset {
  label: string; font: string; ui: string; size: number; r: number;
  light: Colors; dark: Colors;
}

export const PRESETS: Record<StyleKey, Preset> = {
  minimal: {
    label: 'Минимализм', font: 'Inter', ui: 'Inter', size: 26, r: 6,
    light: { bg: '#F5F5F5', panel: '#FFFFFF', line: '#E6E6E6', text: '#1E1E1E', muted: '#5F5F5F', acc: '#0A6FCB', acc2: '#C2410C' },
    dark: { bg: '#1E1E1E', panel: '#2C2C2C', line: '#3A3A3A', text: '#F5F5F5', muted: '#A8A8A8', acc: '#3DA8FF', acc2: '#FF9A62' }
  },
  techno: {
    label: 'Техно', font: 'JetBrains Mono', ui: 'JetBrains Mono', size: 22, r: 2,
    light: { bg: '#EEF2EF', panel: '#E3E9E5', line: '#C4CFC8', text: '#0B1611', muted: '#4A5E54', acc: '#00764D', acc2: '#7B3FC9' },
    dark: { bg: '#0A0F0C', panel: '#0F1612', line: '#203027', text: '#C9F5DC', muted: '#82A493', acc: '#3DFF9A', acc2: '#C792FF' }
  },
  classic: {
    label: 'Классика', font: 'PT Serif', ui: 'PT Serif', size: 27, r: 4,
    light: { bg: '#F6F0E4', panel: '#EFE6D4', line: '#D9CBB0', text: '#2A2018', muted: '#695947', acc: '#9C3D22', acc2: '#2F5D7C' },
    dark: { bg: '#1D1814', panel: '#241E19', line: '#3B3229', text: '#EEE4D2', muted: '#B0A28D', acc: '#EB946E', acc2: '#8FB8D6' }
  },
  soft: {
    label: 'Мягкий', font: 'Nunito', ui: 'Nunito', size: 26, r: 14,
    light: { bg: '#F5F2FC', panel: '#FFFFFF', line: '#E2DBF3', text: '#262039', muted: '#625A7A', acc: '#6544D6', acc2: '#C93A75' },
    dark: { bg: '#1A1824', panel: '#232030', line: '#363049', text: '#EEEAF8', muted: '#AAA2C4', acc: '#BBA6FF', acc2: '#FF92BF' }
  }
};

export const FONT_STACKS: Record<string, string> = {
  'Inter': "'Inter', system-ui, sans-serif",
  'JetBrains Mono': "'JetBrains Mono', ui-monospace, monospace",
  'PT Serif': "'PT Serif', Georgia, serif",
  'Nunito': "'Nunito', system-ui, sans-serif",
  'Literata': "'Literata', Georgia, serif",
  'Golos Text': "'Golos Text', system-ui, sans-serif",
  'IBM Plex Sans': "'IBM Plex Sans', system-ui, sans-serif"
};

export function resolveDark(mode: Mode): boolean {
  if (mode === 'system') return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  return mode === 'dark';
}

export function buildTokens(style: StyleKey, dark: boolean, custom: CustomTokens): Tokens {
  const p = PRESETS[style] ?? PRESETS.minimal;
  return {
    ...(dark ? p.dark : p.light),
    fontName: p.font, uiName: p.ui, size: p.size, lh: 1.5, ls: 0, r: p.r, border: 1,
    density: 'normal', mark: 'acute',
    ...custom
  };
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1, 7), 16);
  const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}

export function lineHeightPx(t: Tokens): number {
  const extra = ({ compact: -0.1, normal: 0.3, loose: 0.7 } as const)[t.density] ?? 0.3;
  return Math.round(t.size * Math.max(1, t.lh + extra));
}

/** Записывает токены в CSS-переменные корня документа. */
export function applyTokens(t: Tokens, dark: boolean) {
  const s = document.documentElement.style;
  const alpha = dark ? '38' : '26';
  const set = (k: string, v: string) => s.setProperty(k, v);
  set('--bg', t.bg); set('--panel', t.panel); set('--line', t.line); set('--text', t.text);
  set('--muted', t.muted); set('--acc', t.acc); set('--acc2', t.acc2);
  set('--acc-soft', t.acc + alpha); set('--acc2-soft', t.acc2 + alpha);
  set('--on-acc', luminance(t.acc) > 0.3 ? '#111111' : '#FFFFFF');
  set('--font', FONT_STACKS[t.fontName] ?? FONT_STACKS.Inter);
  set('--ui', FONT_STACKS[t.uiName] ?? FONT_STACKS.Inter);
  set('--mono', FONT_STACKS['JetBrains Mono']);
  set('--size', t.size + 'px');
  set('--lh', String(t.lh));
  set('--ls', t.ls + 'em');
  set('--r', t.r + 'px');
  set('--r-in', Math.max(t.r - 2, 0) + 'px');
  set('--border', t.border + 'px');
  // Высота строки редактора в целых пикселях, чтобы текст, подсветка и колонки совпадали
  set('--line-h', lineHeightPx(t) + 'px');
  set('--shadow', dark ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.16)');
  set('--dot-r', t.r >= 12 ? '50%' : '2px');
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}
