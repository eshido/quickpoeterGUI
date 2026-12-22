<script lang="ts">
  import { app, type Highlight } from '../lib/state.svelte';
  import { ACCENT, wordAt } from '../lib/analysis';

  let { setStress }: { setStress: (i: number) => void } = $props();

  const poem = $derived(app.poem);
  const lineIdx = $derived(app.text.slice(0, app.caret).split('\n').length - 1);
  const line = $derived(poem.lines[lineIdx]);
  const word = $derived.by(() => {
    const w = wordAt(app.text, app.caret);
    if (!w || !line) return null;
    const lineStart = app.text.lastIndexOf('\n', app.caret - 1) + 1;
    const pw = line.words.find((x) => x.start === w.start - lineStart);
    if (!pw) return null;
    const letters: { ch: string; vi: number }[] = [];
    let vi = -1;
    for (const ch of pw.text) {
      if (ch === ACCENT) continue;
      const isV = 'аеёиоуыэюя'.includes(ch.toLowerCase());
      if (isV) vi++;
      letters.push({ ch, vi: isV ? vi : -1 });
    }
    return { pw, letters };
  });
  const stressedPositions = $derived(line ? line.syls.map((s, i) => (s.kind === 'P' || s.kind === 'mono' ? i + 1 : 0)).filter(Boolean) : []);
  const pyrr = $derived(line ? line.cells.filter((c) => c === 'strong').length : 0);
  const SOURCE: Record<string, string> = { manual: 'ударение поставлено вручную', yo: 'ударение по букве «ё»', dict: 'по словарю', mono: 'односложное', unknown: 'нет в словаре — поставьте ударение', none: '' };
  const hls: { k: Highlight; label: string }[] = [{ k: 'stress', label: 'Ударения' }, { k: 'asson', label: 'Ассонансы' }, { k: 'none', label: 'Нет' }];
  const endsSummary = $derived(poem.lines.filter((l) => !l.blank && l.end).map((l) => l.end).slice(0, 8));
</script>

<aside class="props scroll" aria-label="Свойства стихотворения">
  <div class="panel-head">Стихотворение</div>

  <div class="sec-h"><span>Размер</span>{#if !app.dictReady}<span class="muted">словарь загружается…</span>{/if}</div>
  <div class="pad stack">
    {#if poem.meter}
      <div class="big">{poem.meter.full}</div>
      <div class="muted small">{poem.meter.fit} из {poem.meter.total} строк в размере · схема {poem.meter.scheme}</div>
      <button class="link" onclick={() => app.update({ panel: 'theory' })}>Что такое {poem.meter.name.toLowerCase()} →</button>
    {:else}
      <div class="big">Не определён</div>
      <div class="muted small">Слишком мало строк или текст не укладывается в классические размеры (возможно, дольник или верлибр).</div>
    {/if}
  </div>

  {#if endsSummary.length}
    <div class="sec-h"><span>Окончания</span></div>
    <div class="pad row-wrap">{#each endsSummary as e}<span class="letter">{e}</span>{/each}</div>
  {/if}

  {#if poem.stanzas.length}
    <div class="sec-h"><span>Рифмовка</span><span class="muted">прописные — женские, строчные — мужские</span></div>
    <div class="pad stack">
      {#each poem.stanzas.slice(0, 6) as st, i}
        <div class="row-wrap"><span class="mono">{st.letters}</span>{#if st.name}<span class="small">{st.name}</span>{/if}{#if poem.stanzas.length > 1}<span class="muted small">строфа {i + 1}</span>{/if}</div>
      {/each}
    </div>
  {/if}

  <div class="sec-h"><span>Подсветка</span></div>
  <div class="pad">
    <div class="seg" role="group" aria-label="Подсветка">
      {#each hls as h}<button aria-pressed={app.settings.highlight === h.k} onclick={() => app.update({ highlight: h.k })}>{h.label}</button>{/each}
    </div>
  </div>

  {#if line && !line.blank}
    <div class="sec-h"><span>Строка {lineIdx + 1}</span></div>
    <div class="list-row"><span>Слогов</span><b>{line.syls.length}</b></div>
    <div class="list-row"><span>Ударные слоги</span><span class="mono">{stressedPositions.join(' · ') || '—'}</span></div>
    {#if poem.meter}
      <div class="list-row"><span>Стоп</span><b>{line.feet}</b></div>
      <div class="list-row"><span>В размере</span><span class:warn={!line.inMeter}>{line.inMeter ? 'да' : 'сбой ритма'}</span></div>
      {#if pyrr}<div class="list-row"><span>Пропуски ударения</span><span class="muted">{pyrr} (пиррихий)</span></div>{/if}
    {/if}
  {/if}

  {#if word}
    <div class="sec-h"><span>Слово</span><span class="muted">{SOURCE[word.pw.source]}</span></div>
    <div class="pad stack">
      <div class="word" role="group" aria-label="Выберите ударную гласную">
        {#each word.letters as l}
          {#if l.vi >= 0}
            <button class="vowel" class:on={word.pw.stress === l.vi} disabled={app.readonly} title="Ударение сюда" onclick={() => setStress(l.vi)}>{l.ch}</button>
          {:else}<span>{l.ch}</span>{/if}
        {/each}
      </div>
      <div class="muted small">Клик по гласной ставит ударение, повторный — снимает. Горячая клавиша: Ctrl+'.</div>
    </div>
  {/if}

  {#if poem.unknown.length}
    <div class="sec-h"><span>Нет в словаре</span><span class="muted">{poem.unknown.length}</span></div>
    <div class="pad row-wrap">{#each poem.unknown.slice(0, 24) as u}<span class="chip">{u}</span>{/each}</div>
  {/if}
</aside>

<style>
  .props { width: var(--right-w); flex-shrink: 0; overflow-x: hidden; background: var(--panel); border-left: var(--border) solid var(--line); padding-bottom: 20px; }
  .big { font-size: 18px; font-weight: 700; }
  .small { font-size: 12px; }
  .mono { font-family: var(--mono); font-weight: 700; letter-spacing: .08em; color: var(--acc); }
  .row-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .warn { color: var(--acc2); font-weight: 600; }
  .word { display: flex; flex-wrap: wrap; align-items: center; font-family: var(--font); font-size: 22px; }
  .vowel { border: 1px solid var(--line); background: var(--bg); border-radius: var(--r); min-width: 30px; height: 36px; margin: 0 1px; font-size: 22px; font-family: var(--font); }
  .vowel:hover:not(:disabled) { border-color: var(--acc); }
  .vowel.on { background: var(--acc); color: var(--on-acc); border-color: var(--acc); }
</style>
