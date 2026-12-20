<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import { THEORY } from '../../lib/theory';
  const cur = $derived(app.poem.meter?.key);
  const parts = (ex: string) => ex.split(/(\+[а-яё])/i).map((p) => (p.startsWith('+') ? { t: p.slice(1), st: true } : { t: p, st: false }));
</script>

<div class="pad stack">
  <button class="btn-primary wide" onclick={() => (app.view = 'book')}>Открыть учебник (F1)</button>
  <button class="btn-ghost" onclick={() => (app.view = 'trainer')}>Тренажёр</button>
</div>
<div class="sec-h"><span>Стопы</span></div>
{#each THEORY.feet as f}
  <div class="card" class:cur={cur === f.key}>
    <div class="top"><b>{f.name}</b><span class="scheme">{f.scheme}</span></div>
    <div class="muted small">{f.desc}</div>
    <div class="ex">{#each parts(f.ex) as p}<span class:st={p.st}>{p.t}</span>{/each}</div>
    <div class="muted tiny">{f.author}</div>
    {#if cur === f.key}<div class="tag">В вашем тексте</div>{/if}
  </div>
{/each}

<div class="sec-h"><span>Окончания (клаузулы)</span></div>
{#each THEORY.ends as e}
  <div class="def-row"><span class="letter">{e.k}</span><div class="col"><b>{e.name}</b><span class="muted">{e.desc}</span></div></div>
{/each}

<div class="sec-h"><span>Рифмовка</span></div>
{#each THEORY.schemes as s}
  <div class="def-row"><span class="sk">{s.k}</span><div class="col"><b>{s.name}</b><span class="muted">{s.desc}</span></div></div>
{/each}

<div class="sec-h"><span>Рифма</span></div>
{#each THEORY.rhyme as s}
  <div class="def-row"><div class="col"><b>{s.k}</b><span class="muted">{s.desc}</span></div></div>
{/each}

<div class="sec-h"><span>Строфы и термины</span></div>
{#each THEORY.terms as s}
  <div class="def-row"><div class="col"><b>{s.k}</b><span class="muted">{s.desc}</span></div></div>
{/each}

<div class="sec-h"><span>Как читать подсказки редактора</span></div>
{#each THEORY.legend as s}
  <div class="def-row"><div class="col"><b>{s.k}</b><span class="muted">{s.desc}</span></div></div>
{/each}

<style>
  .card { margin: 0 12px 8px; padding: 10px 12px; border-radius: calc(var(--r) + 2px); border: 1px solid var(--line); background: var(--bg); display: flex; flex-direction: column; gap: 5px; }
  .card.cur { border-color: var(--acc); }
  .top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13px; }
  .scheme { font-family: var(--mono); color: var(--acc); letter-spacing: .1em; }
  .small { font-size: 12px; } .tiny { font-size: 11px; }
  .ex { font-family: var(--font); font-size: 15px; }
  .st { color: var(--acc); font-weight: 700; }
  .sk { font-family: var(--mono); font-weight: 700; color: var(--acc); width: 44px; flex-shrink: 0; }
</style>
