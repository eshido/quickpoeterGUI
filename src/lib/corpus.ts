// Материал для тренажёра: строки встроенной классики с размером, стопностью и рифмами.
import * as api from './api';
import { analyze, type StressDict } from './analysis';

export interface MeterTask { text: string; key: string; name: string; feet: number; poem: string }
export interface LineTask { given: string; answer: string; key: string; name: string; feet: number; end: string; poem: string }

export async function buildCorpus(ensure: (t: string) => Promise<StressDict>): Promise<{ meter: MeterTask[]; line: LineTask[] }> {
  const classics = await api.listClassics();
  const meter: MeterTask[] = [], line: LineTask[] = [];
  for (const c of classics) {
    const d = await ensure(c.text);
    const p = analyze(c.text, d);
    if (!p.meter) continue;
    const { key, name } = p.meter;
    p.lines.forEach((l) => {
      const known = l.words.every((w) => w.source !== 'unknown');
      if (!l.blank && known && l.inMeter && l.syls.length && l.feet > 0) meter.push({ text: l.text.replace(/[—–-]\s*$/, '').trim(), key, name, feet: l.feet, poem: c.title + ' — ' + c.author.split(',')[0] });
    });
    // Пары рифмующихся строк одной строфы, обе в размере
    for (const st of p.stanzas) {
      const g = p.lines.slice(st.from, st.to + 1);
      g.forEach((a, i) => {
        const known = (x: typeof a) => x.words.every((w) => w.source !== 'unknown');
        if (!a.inMeter || !a.letter || !known(a)) return;
        const j = g.findIndex((b, k) => k > i && b.letter === a.letter && b.inMeter);
        if (j > i) line.push({ given: a.text.trim(), answer: g[j].text.trim(), key, name, feet: g[j].feet, end: g[j].end, poem: c.title + ' — ' + c.author.split(',')[0] });
      });
    }
  }
  return { meter, line };
}

export const RHYME_TARGETS = ['любовь', 'мечта', 'дорога', 'ночь', 'весна', 'огонь', 'звезда', 'луна', 'душа', 'судьба', 'волна', 'тишина', 'печаль',
  'рассвет', 'окно', 'зима', 'дождь', 'полёт', 'свобода', 'разлука', 'память', 'ветер', 'море', 'небо', 'слово', 'время', 'город', 'песня', 'утро', 'тайна',
  'надежда', 'дыханье', 'листва', 'закат', 'пламя', 'снег', 'река', 'покой', 'мгновенье', 'тоска'];

export const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
