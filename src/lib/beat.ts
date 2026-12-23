// Режим «Бит»: раскладка слогов строки по 16-м долям такта и готовые ритмы ударных.
import { buildLine, type StressDict } from './analysis';

export const STEPS = 16; // шагов в такте 4/4 (шестнадцатые)
export const PICKUP = 4; // шагов затакта перед первой долей (слоги «до раза», как «я пи-ШУ»)
export type Track = 'kick' | 'snare' | 'hat';
export const TRACKS: { key: Track; name: string }[] = [
  { key: 'kick', name: 'Бочка' },
  { key: 'snare', name: 'Малый' },
  { key: 'hat', name: 'Хэт' }
];
export type Pattern = Record<Track, boolean[]>;

const P = (s: string) => [...s].map((c) => c === 'x');
export const PRESETS: { key: string; name: string; bpm: number; p: Pattern }[] = [
  { key: 'boombap', name: 'Бум-бэп', bpm: 90, p: { kick: P('x.........x.x...'), snare: P('....x.......x...'), hat: P('x.x.x.x.x.x.x.x.') } },
  { key: 'trap', name: 'Трэп', bpm: 140, p: { kick: P('x......x..x.....'), snare: P('........x.......'), hat: P('xxxxxxxxxxxxxxxx') } },
  { key: 'pop', name: 'Поп', bpm: 110, p: { kick: P('x...x...x...x...'), snare: P('....x.......x...'), hat: P('..x...x...x...x.') } },
  { key: 'rock', name: 'Рок', bpm: 120, p: { kick: P('x.......x.x.....'), snare: P('....x.......x...'), hat: P('x.x.x.x.x.x.x.x.') } },
  { key: 'empty', name: 'Пусто', bpm: 100, p: { kick: P('................'), snare: P('................'), hat: P('................') } }
];
export const clonePattern = (p: Pattern): Pattern => ({ kick: [...p.kick], snare: [...p.snare], hat: [...p.hat] });

export interface BeatSyl { text: string; stressed: boolean; mono: boolean; step: number; offBeat: boolean }
export interface BeatLine {
  text: string; syls: BeatSyl[]; bars: number;
  hits: number; stresses: number;  // ударных на долях / всего ударных
  density: number;                 // слогов на такт
  hints: string[];
}

/** Делит строку на слоги для показа: согласные после гласной уходят в следующий слог (откр. слог). */
function chunks(text: string, dict: StressDict) {
  const l = buildLine(text, dict);
  const out: { text: string; stressed: boolean; mono: boolean }[] = [];
  let pending = ''; // слова без гласных («в», «к», «с») приклеиваются к следующему слогу
  l.words.forEach((w, wi) => {
    const syls = l.syls.filter((s) => s.word === wi);
    if (!syls.length) { pending += w.text + ' '; return; }
    let from = w.start;
    syls.forEach((s, k) => {
      const to = k === syls.length - 1 ? w.end : s.pos + 1;
      out.push({ text: (k === 0 ? pending : '') + text.slice(from, to).replace(/\u0301/g, ''), stressed: s.kind === 'P', mono: s.kind === 'mono' });
      from = to;
    });
    pending = '';
  });
  return out;
}

/** Вес доли: 0 — сильная (раз, два, три, четыре), 1 — восьмая, 2 — шестнадцатая. */
const weight = (step: number) => { const s = ((step % 4) + 4) % 4; return s === 0 ? 0 : s === 2 ? 1 : 2; };
const mod = (st: number) => ((st % STEPS) + STEPS) % STEPS;

/**
 * Раскладка слогов по шагам динамическим программированием:
 * ударные тянутся на сильные доли и удары бочки/малого, безударные — между ними,
 * интервалы стараются держать ровными. Если слогов слишком много, строка занимает два такта.
 */
export function layoutLine(text: string, dict: StressDict, pattern: Pattern, forceBars = 0, maxPickup = PICKUP): BeatLine {
  const ch = chunks(text, dict);
  const n = ch.length;
  const stresses = ch.filter((c) => c.stressed).length;
  if (!n) return { text, syls: [], bars: 1, hits: 0, stresses: 0, density: 0, hints: [] };
  const bars = forceBars || (n > 14 ? 2 : 1);
  const S = STEPS * bars;
  const ideal = S / Math.max(n, 1);
  const accent = (st: number) => pattern.kick[mod(st)] || pattern.snare[mod(st)];
  const cost = (i: number, st: number) => {
    const w = weight(st);
    if (ch[i].stressed) return (w === 0 ? 0 : w === 1 ? 1.6 : 4) - (accent(st) ? 0.5 : 0);
    if (ch[i].mono) return w === 0 ? 0 : w === 1 ? 0.3 : 0.6;
    return w === 0 ? 0.8 : 0;
  };
  const INF = 1e9;
  const W = S + PICKUP; // позиции p = 0..W-1 соответствуют шагам p - PICKUP (отрицательные — затакт)
  const dp = Array.from({ length: n }, () => new Array(W).fill(INF));
  const from = Array.from({ length: n }, () => new Array(W).fill(-1));
  for (let p = PICKUP - maxPickup; p < W; p++) { const st = p - PICKUP; dp[0][p] = cost(0, st) + (st < 0 ? -st * 0.2 : st * 0.08); }
  for (let i = 1; i < n; i++)
    for (let p = i; p < W; p++) {
      const c = cost(i, p - PICKUP);
      for (let q = i - 1; q < p; q++) {
        if (dp[i - 1][q] >= INF) continue;
        const g = p - q;
        const v = dp[i - 1][q] + c + 0.15 * (g - ideal) * (g - ideal) / ideal;
        if (v < dp[i][p]) { dp[i][p] = v; from[i][p] = q; }
      }
    }
  let end = -1, best = INF;
  for (let p = PICKUP; p < W; p++) if (dp[n - 1][p] < best) { best = dp[n - 1][p]; end = p; }
  if (end < 0) { // слогов больше, чем шагов: кладём подряд, лишние за край
    return finish(text, ch.map((c, i) => ({ ...c, step: i - PICKUP, offBeat: false })), bars, n, stresses);
  }
  const steps: number[] = new Array(n);
  for (let i = n - 1, p = end; i >= 0; i--) { steps[i] = p - PICKUP; p = from[i][p]; }
  return finish(text, ch.map((c, i) => ({ ...c, step: steps[i], offBeat: c.stressed && weight(steps[i]) === 2 })), bars, n, stresses);
}

function finish(text: string, syls: BeatSyl[], bars: number, n: number, stresses: number): BeatLine {
  const hits = syls.filter((s) => s.stressed && weight(s.step) === 0).length;
  const density = n / bars;
  const hints: string[] = [];
  if (n > STEPS * bars + PICKUP) hints.push(`${n} слогов не помещаются даже в ${bars} такта — разбейте строку`);
  else if (density > 13) hints.push(`плотно: ${n} слогов на ${bars === 1 ? 'такт' : bars + ' такта'}, читать придётся скороговоркой`);
  else if (density < 5) hints.push('мало слогов — строка будет тянуться, можно добавить слово или петь распевно');
  const off = syls.filter((s) => s.offBeat).map((s) => '«' + s.text.trim() + '»');
  if (off.length) hints.push(`ударение мимо доли: ${off.join(', ')}`);
  if (stresses && hits / stresses < 0.5 && !off.length) hints.push('меньше половины ударений попадает на доли');
  return { text, syls, bars, hits, stresses, density, hints };
}

/** Раскладка всего текста: пустые строки пропускаются. */
export function layoutText(text: string, dict: StressDict, pattern: Pattern, forceBars = 0): BeatLine[] {
  // Затакт звучит в хвосте предыдущей строки, поэтому даём ему только свободные шаги
  const out: BeatLine[] = [];
  let free = PICKUP;
  for (const l of text.split('\n').filter((x) => /[а-яё]/i.test(x))) {
    const b = layoutLine(l, dict, pattern, forceBars, free);
    out.push(b);
    const last = b.syls.length ? b.syls[b.syls.length - 1].step : -1;
    free = Math.max(0, Math.min(PICKUP, b.bars * STEPS - 1 - last));
  }
  return out;
}

/** Темп по нажатиям: среднее по последним интервалам. */
export function tapBpm(times: number[]): number | null {
  const t = times.slice(-6);
  if (t.length < 3) return null;
  const d: number[] = [];
  for (let i = 1; i < t.length; i++) d.push(t[i] - t[i - 1]);
  const avg = d.reduce((a, b) => a + b, 0) / d.length;
  return Math.round(Math.min(200, Math.max(50, 60000 / avg)));
}
