<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import * as api from '../../lib/api';
  import { wordKey, rhymeLevel, LEVEL_RU, type RhymeLevel } from '../../lib/analysis';

  let { insert }: { insert: (w: string) => void } = $props();

  const THEME_RU: Record<string, string> = { Art: 'Искусство', Battle: 'Битва', Love: 'Любовь', Epic: 'Эпос', Fear: 'Страх', Dark: 'Тьма' };
  let themes = $state<string[]>([]);
  let mean = $state<string>('');
  let syl = $state<string>('any');
  let kind = $state<'all' | 'exact' | 'near'>('all');
  let shownCut = $state(0);
  let results = $state<Row[]>([]);
  let busy = $state(false);
  let error = $state('');
  let lastQuery = $state('');
  let q = $state('');
  let lastExternal = '';

  $effect(() => { api.getThemes().then((t) => (themes = t)); });
  // Ctrl+R в редакторе кладёт слово в app.rhymeQuery — подхватываем и ищем
  $effect(() => { const ext = app.rhymeQuery; if (ext && ext !== lastExternal) { lastExternal = ext; q = ext; search(); } });

  const VOW = 'аеёиоуыэюя';
  type Row = api.Rhyme & { level: RhymeLevel };
  async function search() {
    const raw = q.trim().toLowerCase();
    if (!raw) return;
    lastQuery = raw;
    busy = true; error = '';
    // Ручное ударение (знак U+0301) переводим в формат ядра: апостроф после гласной
    const coreQuery = raw.replace(/\u0301/g, "'");
    try {
      let qStress = -1;
      const mi = raw.indexOf('\u0301');
      if (mi > 0) { qStress = [...raw.slice(0, mi)].filter((c) => VOW.includes(c)).length - 1; }
      else { const s = await api.findStresses([raw]); qStress = s[0]?.[0] ?? -1; }
      const bare = raw.replace(/\u0301/g, '');
      const [sem, idx] = await Promise.all([
        api.getRhymes(coreQuery, 150, mean || null, mean === 'Auto' ? app.text.split('\n') : []).catch((e) => { if (qStress < 0) throw e; return [] as api.Rhyme[]; }),
        api.exactRhymes(bare, qStress >= 0 ? qStress : null, 120),
      ]);
      const qk = qStress >= 0 ? wordKey(bare, qStress) : '';
      // Уровень считаем одной функцией для всех источников — так оценка совпадает с редактором
      const rate = (r: api.Rhyme): Row | null => { const l = qk ? rhymeLevel(qk, wordKey(r.word, r.stress)) : null; return l ? { ...r, level: l } : null; };
      const seen = new Set([bare]);
      const out: Row[] = [];
      const push = (list: api.Rhyme[]) => { for (const r of list) { if (seen.has(r.word)) continue; const x = rate(r); if (x) { seen.add(r.word); out.push(x); } } };
      // Со смыслом — сначала подборка ядра по теме; без смысла — сначала точные из индекса
      if (mean) { push(sem); push(idx); } else { push(idx.filter((r) => r.level === 'exact')); push(sem); push(idx); }
      const order: Record<RhymeLevel, number> = { exact: 0, approx: 1, weak: 2 };
      if (!mean) out.sort((x, y) => order[x.level] - order[y.level]);
      shownCut = sem.length - sem.filter((r) => seen.has(r.word)).length;
      results = out;
      if (!api.inTauri) error = 'Поиск рифм работает в установленной программе.';
    } catch (e) {
      results = []; error = String(e).includes('not found') ? 'Слова нет в словаре. Поставьте ударение: например, «мгнове́нье» (Ctrl+\' в редакторе) или «мгнове\'нье».' : String(e);
    } finally { busy = false; }
  }

  const shown = $derived(results.filter((r) =>
    (syl === 'any' || r.syllables === +syl) && (kind === 'all' || (kind === 'exact' ? r.level === 'exact' : r.level !== 'exact'))
  ).slice(0, 120));
  function stressed(w: string, s: number) {
    let k = -1;
    return [...w].map((c) => { const v = VOW.includes(c); if (v) k++; return { c, st: v && k === s }; });
  }
</script>

<div class="pad stack">
  <form class="row" onsubmit={(e) => { e.preventDefault(); search(); }}>
    <input class="input" placeholder="Слово, например «мгновение»" bind:value={q} aria-label="Рифма к слову" />
    <button class="btn-primary" type="submit" disabled={busy}>{busy ? '…' : 'Найти'}</button>
  </form>
  <div class="row-wrap" role="group" aria-label="Тип рифмы">
    <button class="chip" aria-pressed={kind === 'all'} onclick={() => (kind = 'all')}>Все</button>
    <button class="chip" aria-pressed={kind === 'exact'} onclick={() => (kind = 'exact')}>Точные</button>
    <button class="chip" aria-pressed={kind === 'near'} onclick={() => (kind = 'near')}>Неточные</button>
  </div>
</div>
<label class="field-row">Смысл
  <select class="select" bind:value={mean} onchange={() => { if (q.trim()) search(); }}>
    <option value="">Без смысла</option>
    <option value="Auto">По словам моего текста</option>
    {#each themes as t}<option value={t}>{THEME_RU[t] ?? t}</option>{/each}
  </select>
</label>
<label class="field-row">Слогов
  <select class="select" bind:value={syl}>
    <option value="any">Любое</option>{#each [1, 2, 3, 4, 5, 6] as n}<option value={String(n)}>{n}</option>{/each}
  </select>
</label>

{#if shownCut > 0 && lastQuery}<div class="hint">Скрыто {shownCut} слов, которые не рифмуются по звучанию.</div>{/if}
<div class="sec-h"><span>Результаты</span><span class="muted">{shown.length ? 'клик — вставить в текст' : ''}</span></div>
{#if error}<div class="empty">{error}</div>{/if}
{#if !error && !busy && lastQuery && !shown.length}<div class="empty">Ничего не нашлось с такими фильтрами.</div>{/if}
{#if !lastQuery && !error}<div class="empty">Введите слово или нажмите Ctrl+R, стоя курсором на слове в тексте.</div>{/if}
{#each shown as r}
  <button class="res" onclick={() => insert(r.word)} disabled={app.readonly}>
    <span class="w">{#each stressed(r.word, r.stress) as l}<span class:st={l.st}>{l.c}</span>{/each}</span>
    <span class="lv lv-{r.level}" title={LEVEL_RU[r.level] + ' рифма'}>{LEVEL_RU[r.level]}</span><span class="muted">{r.syllables} сл.</span>
  </button>
{/each}

<style>
  .row { display: flex; gap: 6px; }
  .row-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
  .res { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 6px 16px; border: 0; background: transparent; font-size: 12px; text-align: left; color: var(--text); }
  .res:hover:not(:disabled) { background: var(--acc-soft); }
  .w { font-family: var(--font); font-size: 15px; }
    .hint { padding: 0 16px 6px; font-size: 11px; color: var(--muted); }
  .lv { margin-left: auto; font-size: 11px; color: var(--muted); }
  .lv-exact { color: var(--acc); }
  .lv-weak { opacity: .7; font-style: italic; }
  .st { color: var(--acc); font-weight: 700; }
</style>
