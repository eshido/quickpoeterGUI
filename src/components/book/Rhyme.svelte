<script lang="ts">
  import { SCHEMES, QUIZ } from '../../lib/book';
  import Quiz from './Quiz.svelte';

  let idx = $state(0);
  let showArcs = $state(true);
  const s = $derived(SCHEMES[idx]);
  const ROW = 40;
  const letterOf = (i: number) => s.key[i];
  const colorOf = (i: number) => (s.pairs.findIndex((p) => p.includes(i)) === 0 ? 'var(--acc2)' : 'var(--acc)');
  // Дуга между строками a и b; чем дальше строки — тем шире дуга
  const arc = (a: number, b: number) => {
    const y1 = a * ROW + ROW / 2, y2 = b * ROW + ROW / 2, w = 18 + (b - a) * 16;
    return `M 4 ${y1} C ${w} ${y1}, ${w} ${y2}, 4 ${y2}`;
  };
</script>

<h2>Рифмовка</h2>
<p class="lead">Рифмовка — порядок, в котором рифмуются строки строфы. Его записывают буквами: одинаковые буквы — рифмующиеся строки. Выберите схему и посмотрите, как связаны строки у Пушкина.</p>

<div class="tabs" role="tablist" aria-label="Схема рифмовки">
  {#each SCHEMES as x, i}
    <button role="tab" aria-selected={idx === i} class:on={idx === i} onclick={() => (idx = i)}><b>{x.name}</b><span>{x.key}</span></button>
  {/each}
</div>

<div class="card">
  <div class="muted">{s.desc}</div>
  <div class="stanza">
    <div class="lines">
      {#each s.lines as l, i}
        <div class="line" style:height="{ROW}px"><span class="lt" style:color={colorOf(i)} style:border-color={colorOf(i)}>{letterOf(i)}</span><span class="txt">{l}</span></div>
      {/each}
    </div>
    {#if showArcs}
      <svg width="90" height={s.lines.length * ROW} aria-hidden="true">
        {#each s.pairs as [a, b], k}<path d={arc(a, b)} fill="none" stroke={k === 0 ? 'var(--acc2)' : 'var(--acc)'} stroke-width="2.5" stroke-linecap="round" />{/each}
      </svg>
    {/if}
  </div>
  <div class="row"><span class="muted small">{s.author}</span><label class="check inline"><input type="checkbox" bind:checked={showArcs} />Показывать связи</label></div>
</div>

<div class="card tips">
  <b>Как редактор показывает рифмовку</b>
  <span class="muted">У каждой строки справа — буква. Прописная (А) — женская рифма, строчная (б) — мужская. Пунктирная рамка — у строки пока нет пары в строфе. Под «Рифмовкой» в правой панели — схема и её название.</span>
</div>

<Quiz items={QUIZ.rhyme} />

<style>
  h2 { margin: 0 0 6px; font-size: 22px; }
  .lead { margin: 0 0 18px; color: var(--muted); line-height: 1.55; max-width: 720px; }
  .tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 14px; }
  .tabs button { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; border-radius: calc(var(--r) + 2px); border: 1px solid var(--line); background: var(--panel); color: var(--text); }
  .tabs button span { font-family: var(--mono); color: var(--acc); }
  .tabs button.on { border-color: var(--acc); background: var(--acc-soft); }
  .card { padding: 18px 20px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); margin-bottom: 14px; display: flex; flex-direction: column; gap: 12px; }
  .stanza { display: flex; align-items: flex-start; gap: 4px; }
  .line { display: flex; align-items: center; gap: 12px; }
  .lt { width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; border: 2px solid; border-radius: var(--r); font-weight: 800; font-size: 13px; }
  .txt { font-family: var(--font); font-size: 19px; white-space: nowrap; }
  .row { display: flex; justify-content: space-between; align-items: center; }
  .small { font-size: 12px; }
  .inline { padding: 0; }
  .tips { gap: 6px; line-height: 1.5; }
</style>
