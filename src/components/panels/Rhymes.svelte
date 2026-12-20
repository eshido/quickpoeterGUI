<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import * as api from '../../lib/api';

  let { insert }: { insert: (w: string) => void } = $props();

  const THEME_RU: Record<string, string> = { Art: 'Искусство', Battle: 'Битва', Love: 'Любовь', Epic: 'Эпос', Fear: 'Страх', Dark: 'Тьма' };
  let themes = $state<string[]>([]);
  let mean = $state<string>('');
  let syl = $state<string>('any');
  let kind = $state<'all' | 'exact' | 'near'>('all');
  let results = $state<(api.Rhyme & { exact: boolean })[]>([]);
  let busy = $state(false);
  let error = $state('');
  let lastQuery = $state('');
  let q = $state('');
  let lastExternal = '';

  $effect(() => { api.getThemes().then((t) => (themes = t)); });
  // Ctrl+R в редакторе кладёт слово в app.rhymeQuery — подхватываем и ищем
  $effect(() => { const ext = app.rhymeQuery; if (ext && ext !== lastExternal) { lastExternal = ext; q = ext; search(); } });

  const VOW = 'аеёиоуыэюя';
  function tailOf(word: string, stress: number) {
    let k = -1;
    for (let i = 0; i < word.length; i++) if (VOW.includes(word[i])) { k++; if (k === stress) return norm(word.slice(i), word.slice(0, i)); }
    return '';
  }
  // Упрощённая нормализация, как в анализаторе рифмовки
  function norm(t: string, before: string) {
    let raw = t.replace(/[ьъ]/g, '');
    if (raw.length === 1 && before) raw = before[before.length - 1] + raw;
    const VM: Record<string, string> = { 'я': 'а', 'ю': 'у', 'е': 'э', 'ё': 'о', 'ы': 'и' };
    const RD: Record<string, string> = { 'о': 'а', 'э': 'и' };
    const DV: Record<string, string> = { 'б': 'п', 'в': 'ф', 'г': 'к', 'д': 'т', 'ж': 'ш', 'з': 'с' };
    let out = ''; let seen = false;
    for (let i = 0; i < raw.length; i++) {
      let c = raw[i];
      if (VOW.includes(c)) { c = VM[c] ?? c; if (seen) c = RD[c] ?? c; seen = true; }
      else if (i === raw.length - 1) c = DV[c] ?? c;
      if (out[out.length - 1] !== c) out += c;
    }
    return out;
  }

  async function search() {
    const raw = q.trim().toLowerCase();
    if (!raw) return;
    lastQuery = raw;
    busy = true; error = '';
    // Ручное ударение (знак U+0301) переводим в формат ядра: апостроф после гласной
    const coreQuery = raw.replace(/\u0301/g, "'");
    try {
      const res = await api.getRhymes(coreQuery, 120, mean || null, mean === 'Auto' ? app.text.split('\n') : []);
      let qStress = -1;
      const mi = raw.indexOf('\u0301');
      if (mi > 0) { qStress = [...raw.slice(0, mi)].filter((c) => VOW.includes(c)).length - 1; }
      else { const s = await api.findStresses([raw]); qStress = s[0]?.[0] ?? -1; }
      const bare = raw.replace(/\u0301/g, '');
      const qt = qStress >= 0 ? tailOf(bare, qStress) : '';
      results = res.filter((r) => r.word !== bare).map((r) => ({ ...r, exact: !!qt && tailOf(r.word, r.stress) === qt }));
      if (!api.inTauri) error = 'Поиск рифм работает в установленной программе.';
    } catch (e) {
      results = []; error = String(e).includes('not found') ? 'Слова нет в словаре. Поставьте ударение: например, «мгнове́нье» (Ctrl+\' в редакторе) или «мгнове\'нье».' : String(e);
    } finally { busy = false; }
  }

  const shown = $derived(results.filter((r) =>
    (syl === 'any' || r.syllables === +syl) && (kind === 'all' || (kind === 'exact' ? r.exact : !r.exact))
  ).slice(0, 80));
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

<div class="sec-h"><span>Результаты</span><span class="muted">{shown.length ? 'клик — вставить в текст' : ''}</span></div>
{#if error}<div class="empty">{error}</div>{/if}
{#if !error && !busy && lastQuery && !shown.length}<div class="empty">Ничего не нашлось с такими фильтрами.</div>{/if}
{#if !lastQuery && !error}<div class="empty">Введите слово или нажмите Ctrl+R, стоя курсором на слове в тексте.</div>{/if}
{#each shown as r}
  <button class="res" onclick={() => insert(r.word)} disabled={app.readonly}>
    <span class="w">{#each stressed(r.word, r.stress) as l}<span class:st={l.st}>{l.c}</span>{/each}</span>
    <span class="muted">{r.syllables} сл.{r.exact ? ' · точная' : ''}</span>
  </button>
{/each}

<style>
  .row { display: flex; gap: 6px; }
  .row-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
  .res { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; padding: 6px 16px; border: 0; background: transparent; font-size: 12px; text-align: left; color: var(--text); }
  .res:hover:not(:disabled) { background: var(--acc-soft); }
  .w { font-family: var(--font); font-size: 15px; }
  .st { color: var(--acc); font-weight: 700; }
</style>
