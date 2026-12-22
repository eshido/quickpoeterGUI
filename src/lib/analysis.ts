// Анализ стиха: слоги, ударения, размер, стопность, окончания, рифмовка.
// Ударения берутся из ручной разметки (знак ударения U+0301 после гласной),
// из буквы «ё» и из словаря Зализняка (через бэкенд). Анализ — эвристика, не экспертиза.

export const ACCENT = '\u0301';
const VOWELS = 'аеёиоуыэюя';
const isVowel = (c: string) => VOWELS.includes(c.toLowerCase());
const WORD_RE = /[а-яёА-ЯЁ\u0301]+/g;

export type StressInfo = number[]; // варианты ударения (индексы гласных в слове), первый — основной; [] — нет в словаре
export type StressDict = Map<string, StressInfo>;

export type SylKind = 'P' | 'S' | 'mono' | 'none' | 'unknown';

export interface Word {
  start: number; end: number; text: string; bare: string;
  vowels: number[];            // индексы гласных в строке
  stress: number | null;       // индекс ударной гласной внутри слова (после выбора варианта под размер)
  alts: number[];              // варианты ударения из словаря (омографы)
  source: 'manual' | 'yo' | 'dict' | 'mono' | 'unknown' | 'none';
}

export interface Syl { pos: number; kind: SylKind; word: number; vi: number }
export type Cell = 'stress' | 'mono' | 'strong' | 'weak' | 'viol' | 'unknown';

export interface Line {
  text: string; blank: boolean; words: Word[]; syls: Syl[];
  last: number;                // индекс последнего ударного слога (-1, если нет)
  end: '' | 'М' | 'Ж' | 'Д' | 'Г';
  tail: string;                // нормализованное окончание для сравнения рифм
  letter: string; partner: boolean;
  cells: Cell[]; inMeter: boolean; feet: number;
}

export interface Meter { key: string; name: string; feetLabel: string; full: string; fit: number; total: number; scheme: string }
export interface Stanza { from: number; to: number; letters: string; name: string }
export interface Poem { lines: Line[]; meter: Meter | null; stanzas: Stanza[]; unknown: string[]; words: number; syllables: number }

export const METERS = [
  { key: 'iamb', name: 'Ямб', period: 2, off: 1, scheme: '◡ —' },
  { key: 'trochee', name: 'Хорей', period: 2, off: 0, scheme: '— ◡' },
  { key: 'dactyl', name: 'Дактиль', period: 3, off: 0, scheme: '— ◡ ◡' },
  { key: 'amphibrach', name: 'Амфибрахий', period: 3, off: 1, scheme: '◡ — ◡' },
  { key: 'anapest', name: 'Анапест', period: 3, off: 2, scheme: '◡ ◡ —' }
] as const;
type MeterDef = (typeof METERS)[number];

/** Слова, которым нужен словарь (многосложные без ручного ударения и без «ё»). */
export function wordsToLookup(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(WORD_RE)) {
    const w = m[0];
    if (w.includes(ACCENT)) continue;
    const low = w.toLowerCase();
    if (low.includes('ё')) continue;
    let v = 0; for (const c of low) if (isVowel(c)) v++;
    if (v > 1) out.add(low);
  }
  return [...out];
}

function parseWord(m: RegExpMatchArray, dict: StressDict): Word {
  const text = m[0]; const start = m.index ?? 0;
  const vowels: number[] = [];
  let manual: number | null = null;
  for (let i = 0; i < text.length; i++) {
    if (isVowel(text[i])) {
      vowels.push(start + i);
      if (text[i + 1] === ACCENT && manual === null) manual = vowels.length - 1;
    }
  }
  const bare = text.replace(/\u0301/g, '').toLowerCase();
  let stress: number | null = null; let alts: number[] = [];
  let source: Word['source'] = 'none';
  if (vowels.length === 0) source = 'none';
  else if (manual !== null) { stress = manual; source = 'manual'; }
  else if (bare.includes('ё')) {
    let k = 0; for (const c of bare) { if (isVowel(c)) { if (c === 'ё') break; k++; } }
    stress = k; source = 'yo';
  } else if (vowels.length === 1) { stress = 0; source = 'mono'; }
  else {
    const d = (dict.get(bare) ?? []).filter((x) => x < vowels.length);
    if (d.length) { stress = d[0]; alts = d; source = 'dict'; } else source = 'unknown';
  }
  return { start, end: start + text.length, text, bare, vowels, stress, alts, source };
}

// ---------- Рифма ----------

const VOWEL_MAP: Record<string, string> = { 'я': 'а', 'ю': 'у', 'е': 'э', 'ё': 'о', 'ы': 'и' };
const DEVOICE: Record<string, string> = { 'б': 'п', 'в': 'ф', 'г': 'к', 'д': 'т', 'ж': 'ш', 'з': 'с' };
const REDUCE: Record<string, string> = { 'о': 'а', 'э': 'и', 'а': 'а', 'у': 'у', 'и': 'и' };

function rhymeTail(line: string, vowelPos: number): string {
  let raw = line.slice(vowelPos).toLowerCase().replace(/[^а-яё]/g, '');
  // Открытое мужское окончание («ты» — «красоты»): берём и предшествующую согласную
  if (raw.length === 1) {
    const before = line.slice(0, vowelPos).toLowerCase().replace(/[^а-яё]/g, '');
    const c = before[before.length - 1];
    if (c && !isVowel(c)) raw = c + raw;
  }
  raw = raw.replace(/ться$|тся$/, 'ца').replace(/[ьъ]/g, '');
  let out = ''; let seenStressed = false;
  for (let i = 0; i < raw.length; i++) {
    let c = raw[i];
    if (isVowel(c)) {
      c = VOWEL_MAP[c] ?? c;
      if (seenStressed) c = REDUCE[c] ?? c; // заударные гласные редуцируются
      seenStressed = true;
    } else if (i === raw.length - 1) c = DEVOICE[c] ?? c;
    if (out[out.length - 1] !== c) out += c;
  }
  return out;
}

function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

export function rhymes(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const va = a.search(/[аоэуи]/), vb = b.search(/[аоэуи]/);
  if (va < 0 || vb < 0 || a[va] !== b[vb]) return false;
  const ta = a.slice(va), tb = b.slice(vb);
  // Открытые мужские («аду́ — гробу́», «ты — красоты́») рифмуются по ударной гласной
  if (ta === tb) return true;
  return Math.min(ta.length, tb.length) >= 3 && lev(ta, tb) <= 1;
}

const LETTERS = 'АБВГДЕЖЗИКЛМНОПРСТ';

function schemeName(letters: string): string {
  const up = letters.toUpperCase();
  const norm = (s: string) => { const m = new Map<string, string>(); return [...s].map((c) => { if (!m.has(c)) m.set(c, 'ABCDEFGH'[m.size]); return m.get(c); }).join(''); };
  const NAMES: Record<string, string> = { ABAB: 'перекрёстная', AABB: 'смежная', ABBA: 'опоясывающая', AAAA: 'сплошная' };
  if (up.length === 4) return NAMES[norm(up)] ?? '';
  if (up.length % 4 === 0 && up.length > 0) {
    const parts = up.match(/.{4}/g)!.map(norm);
    if (parts.every((p) => p === parts[0]) && NAMES[parts[0]]) return NAMES[parts[0]];
  }
  if (up.length === 2 && norm(up) === 'AA') return 'смежная';
  return '';
}

// ---------- Размер ----------

const isStrong = (i: number, m: MeterDef) => i >= m.off && (i - m.off) % m.period === 0;

/** Пересчитывает виды слогов и последний ударный слог по текущим ударениям слов. */
function refresh(l: Line) {
  l.syls.forEach((s) => {
    const w = l.words[s.word];
    s.kind = w.source === 'unknown' ? 'unknown' : w.stress === s.vi ? (w.source === 'mono' ? 'mono' : 'P') : 'none';
  });
  l.last = -1;
  for (let i = l.syls.length - 1; i >= 0; i--) {
    const s = l.syls[i];
    if (s.kind === 'P' || (s.kind === 'mono' && s.word === l.words.length - 1)) { l.last = i; break; }
    if (s.kind === 'unknown') break;
  }
}

/** Для слов-омографов выбирает вариант ударения, попадающий на сильное место размера. */
function chooseVariants(l: Line, m: MeterDef | null) {
  const first = new Map<number, number>();
  l.syls.forEach((s, i) => { if (!first.has(s.word)) first.set(s.word, i); });
  l.words.forEach((w, wi) => {
    if (w.source !== 'dict' || !w.alts.length) return;
    w.stress = w.alts[0];
    if (!m || w.alts.length < 2) return;
    const base = first.get(wi) ?? 0;
    const fit = w.alts.find((a) => isStrong(base + a, m));
    if (fit !== undefined) w.stress = fit;
  });
  refresh(l);
}

function lineCost(l: Line, m: MeterDef): { cost: number; viol: number[] } {
  let cost = 0; const viol: number[] = [];
  l.syls.forEach((s, i) => {
    const strong = isStrong(i, m);
    if (s.kind === 'P' && !strong) { cost += 2; viol.push(i); }
    else if (strong && i <= l.last && s.kind !== 'P' && s.kind !== 'mono' && s.kind !== 'unknown')
      cost += m.period === 2 ? 0.25 : 0.8; // пропуск ударения (пиррихий)
  });
  if (l.last >= 0 && l.last < m.off) cost += 1.5;
  return { cost, viol };
}

function feetOf(l: Line, m: MeterDef): number {
  if (l.last < m.off) return 0;
  return Math.floor((l.last - m.off) / m.period) + 1;
}

function endOf(l: Line): Line['end'] {
  if (l.last < 0) return '';
  const after = l.syls.length - 1 - l.last;
  return after === 0 ? 'М' : after === 1 ? 'Ж' : after === 2 ? 'Д' : 'Г';
}

export function buildLine(t: string, dict: StressDict): Line {
  const words = [...t.matchAll(WORD_RE)].map((m) => parseWord(m, dict));
  const syls: Syl[] = [];
  words.forEach((w, wi) => w.vowels.forEach((pos, vi) => syls.push({ pos, kind: 'none', word: wi, vi })));
  const l = { text: t, blank: t.trim() === '', words, syls, last: -1, end: '', tail: '',
    letter: '', partner: false, cells: [], inMeter: true, feet: 0 } as Line;
  refresh(l);
  return l;
}

export interface Fit { key: string; name: string; scheme: string; cost: number; viol: number[]; feet: number; cells: Cell[]; ok: boolean; end: Line['end']; tail: string; line: Line }

/** Примеряет одну строку к размеру (подбирает ударения омографов под него). */
export function fitLine(text: string, dict: StressDict, key: string): Fit {
  const m = METERS.find((x) => x.key === key) ?? METERS[0];
  const l = buildLine(text, dict);
  chooseVariants(l, m);
  const { cost, viol } = lineCost(l, m);
  const cells: Cell[] = l.syls.map((s, i) => {
    const strong = isStrong(i, m);
    if (s.kind === 'unknown') return 'unknown';
    if (viol.includes(i)) return 'viol';
    if (s.kind === 'P') return 'stress';
    if (s.kind === 'mono') return strong ? 'mono' : 'weak';
    return strong && i <= l.last ? 'strong' : 'weak';
  });
  l.end = endOf(l); l.tail = l.last >= 0 ? rhymeTail(l.text, l.syls[l.last].pos) : '';
  return { key: m.key, name: m.name, scheme: m.scheme, cost, viol, feet: feetOf(l, m), cells, ok: viol.length === 0 && l.last >= 0, end: l.end, tail: l.tail, line: l };
}

/** Примерка строки ко всем пяти размерам, лучшие — первыми. */
export function fitAll(text: string, dict: StressDict): Fit[] {
  return METERS.map((m) => fitLine(text, dict, m.key)).sort((a, b) => a.cost - b.cost);
}

/** Нормализованное окончание отдельного слова для сравнения рифм. */
export function wordTail(word: string, dict: StressDict): string {
  const l = buildLine(word, dict);
  return l.last >= 0 ? rhymeTail(l.text, l.syls[l.last].pos) : '';
}

/** Точная (true), неточная (false) или не рифма (null). */
export function rhymeKind(a: string, b: string): boolean | null {
  if (!a || !b || !rhymes(a, b)) return null;
  const va = a.search(/[аоэуи]/), vb = b.search(/[аоэуи]/);
  return a.slice(va) === b.slice(vb);
}

export function analyze(text: string, dict: StressDict): Poem {
  const lines: Line[] = text.split('\n').map((t) => buildLine(t, dict));

  // Размер: для каждой схемы подбираем варианты омографов и считаем штраф по всем строкам
  const content = () => lines.filter((l) => !l.blank && l.syls.length > 0 && l.last >= 0);
  let best: MeterDef | null = null; let bestCost = Infinity;
  for (const m of METERS) {
    lines.forEach((l) => chooseVariants(l, m));
    const c = content().reduce((s, l) => s + lineCost(l, m).cost, 0);
    if (c < bestCost - 1e-9) { bestCost = c; best = m; }
  }
  const nContent = content().length;
  const ok = best !== null && nContent > 0 && bestCost / nContent <= 1.6;
  lines.forEach((l) => chooseVariants(l, ok ? best : null));

  let meter: Meter | null = null;
  if (ok && best) {
    const feetList: number[] = [];
    let fit = 0;
    for (const l of lines) {
      if (l.blank || l.syls.length === 0) continue;
      const { viol } = lineCost(l, best);
      l.inMeter = viol.length === 0;
      if (l.inMeter && l.last >= 0) fit++;
      l.feet = feetOf(l, best);
      if (l.last >= 0) feetList.push(l.feet);
      l.cells = l.syls.map((s, i) => {
        const strong = isStrong(i, best!);
        if (s.kind === 'unknown') return 'unknown';
        if (viol.includes(i)) return 'viol';
        if (s.kind === 'P') return 'stress';
        if (s.kind === 'mono') return strong ? 'mono' : 'weak';
        return strong && i <= l.last ? 'strong' : 'weak';
      });
    }
    const counts = new Map<number, number>();
    feetList.forEach((f) => counts.set(f, (counts.get(f) ?? 0) + 1));
    const common = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    // Чередование (4/3) — если два значения встречаются почти поровну
    let feetLabel = String(common[0]?.[0] ?? '');
    if (common.length >= 2 && common[1][1] >= common[0][1] * 0.6) feetLabel = [common[0][0], common[1][0]].sort((a, b) => b - a).join('/');
    meter = { key: best.key, name: best.name, feetLabel, full: `${best.name} ${feetLabel}-стопный`, fit, total: nContent, scheme: best.scheme };
  } else {
    for (const l of lines) l.cells = l.syls.map((s) => (s.kind === 'P' ? 'stress' : s.kind === 'mono' ? 'mono' : s.kind === 'unknown' ? 'unknown' : 'weak'));
  }

  for (const l of lines) { l.end = endOf(l); l.tail = l.last >= 0 ? rhymeTail(l.text, l.syls[l.last].pos) : ''; }

  // Строфы и рифмовка
  const stanzas: Stanza[] = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].blank) { i++; continue; }
    let j = i; while (j + 1 < lines.length && !lines[j + 1].blank) j++;
    const group = lines.slice(i, j + 1);
    let next = 0;
    group.forEach((l, k) => {
      // Строки без слогов (заголовки, даты, разделители) в рифмовке не участвуют
      if (l.syls.length === 0) { l.letter = ''; return; }
      let letter = '';
      for (let p = 0; p < k; p++) if (group[p].letter && rhymes(l.tail, group[p].tail)) { letter = group[p].letter.toUpperCase(); group[p].partner = true; l.partner = true; break; }
      if (!letter) letter = LETTERS[next++ % LETTERS.length];
      l.letter = l.end === 'М' ? letter.toLowerCase() : letter;
    });
    const letters = group.map((l) => l.letter).join('');
    if (letters) stanzas.push({ from: i, to: j, letters, name: schemeName(letters) });
    i = j + 1;
  }

  const unknown = [...new Set(lines.flatMap((l) => l.words.filter((w) => w.source === 'unknown').map((w) => w.bare)))];
  const words = lines.reduce((s, l) => s + l.words.length, 0);
  const syllables = lines.reduce((s, l) => s + l.syls.length, 0);
  return { lines, meter, stanzas, unknown, words, syllables };
}

// ---------- Правка ударений ----------

export function wordAt(text: string, pos: number): { start: number; end: number; text: string } | null {
  for (const m of text.matchAll(WORD_RE)) {
    const s = m.index ?? 0, e = s + m[0].length;
    if (pos >= s && pos <= e) return { start: s, end: e, text: m[0] };
  }
  return null;
}

/** Ставит ударение на гласную vowelIdx (индекс среди гласных слова); повторный выбор снимает ручное ударение. */
export function setStress(text: string, start: number, end: number, vowelIdx: number): { text: string; delta: number } {
  const word = text.slice(start, end);
  const bare = word.replace(/\u0301/g, '');
  let k = -1; let out = ''; let had = -1;
  { let kk = -1; for (let i = 0; i < word.length; i++) { if (isVowel(word[i])) kk++; if (word[i] === ACCENT) had = kk; } }
  for (const c of bare) {
    out += c;
    if (isVowel(c)) { k++; if (k === vowelIdx && had !== vowelIdx) out += ACCENT; }
  }
  return { text: text.slice(0, start) + out + text.slice(end), delta: out.length - word.length };
}

/** Текст со знаками ударения у всех многосложных слов (для экспорта). */
export function withStressMarks(poem: Poem): string {
  return poem.lines.map((l) => {
    let s = l.text; let shift = 0;
    for (const w of l.words) {
      if (w.stress === null || w.vowels.length < 2 || w.source === 'manual' || w.source === 'yo') continue;
      const p = w.vowels[w.stress] + 1 + shift;
      s = s.slice(0, p) + ACCENT + s.slice(p); shift++;
    }
    return s;
  }).join('\n');
}

export function stripStressMarks(text: string): string {
  return text.replace(/\u0301/g, '');
}

export function cellSymbol(c: Cell): string {
  return c === 'stress' || c === 'viol' ? '—' : c === 'mono' ? '–' : '◡';
}

// ---------- Ритмический профиль (для неклассических размеров) ----------

export interface Profile { stresses: number[]; intervals: number[]; anacrusis: number; clausula: number }

/** Позиции ударений по словарю (без подгонки под размер) и интервалы между ними. */
export function profileOf(text: string, dict: StressDict): Profile {
  const l = buildLine(text, dict);
  const st: number[] = [];
  l.syls.forEach((s, i) => { if (s.kind === 'P' || (s.kind === 'mono' && s.word === l.words.length - 1)) st.push(i); });
  const intervals = st.slice(1).map((x, i) => x - st[i] - 1);
  return { stresses: st, intervals, anacrusis: st.length ? st[0] : 0, clausula: st.length ? l.syls.length - 1 - st[st.length - 1] : 0 };
}

/** Тип стиха по интервалам между ударениями во всех строках. */
export function verseKind(profiles: Profile[]): { name: string; desc: string } {
  const all = profiles.flatMap((p) => p.intervals);
  if (!all.length) return { name: '—', desc: 'Недостаточно ударений для оценки.' };
  const set = new Set(all);
  const only = (...xs: number[]) => [...set].every((v) => xs.includes(v));
  if (only(1)) return { name: 'Двусложный размер', desc: 'Между ударениями ровно по одному безударному слогу — ямб или хорей.' };
  if (only(2)) return { name: 'Трёхсложный размер', desc: 'Между ударениями ровно по два безударных слога — дактиль, амфибрахий или анапест.' };
  if (only(1, 3)) return { name: 'Двусложный с пропусками', desc: 'Интервалы 1 и 3 — ямб или хорей с пропусками ударений (пиррихиями).' };
  if (only(1, 2)) return { name: 'Дольник', desc: 'Между ударениями то один, то два безударных слога. Частый размер XX века и песен.' };
  if (only(1, 2, 3)) return { name: 'Тактовик', desc: 'Интервалы от одного до трёх безударных слогов. Ритм держится на числе ударений в строке.' };
  return { name: 'Акцентный или свободный стих', desc: 'Интервалы сильно различаются. Ритм создаёт число ударений, паузы и интонация, а не слоговая схема.' };
}
