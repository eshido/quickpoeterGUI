<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import { fitAll, type Fit } from '../../lib/analysis';
  import { QUIZ } from '../../lib/book';
  import Verse from '../Verse.svelte';
  import Cells from '../Cells.svelte';
  import Quiz from './Quiz.svelte';

  const SAMPLES = ['Мороз и солнце; день чудесный!', 'Белеет парус одинокой', 'Буря мглою небо кроет', 'Тучки небесные, вечные странники', 'Я тебе ничего не скажу'];
  let text = $state(SAMPLES[0]);
  let fits = $state<Fit[]>([]);
  let busy = $state(false);

  async function run() {
    if (!text.trim()) { fits = []; return; }
    busy = true;
    const d = await app.ensureWords(text);
    fits = fitAll(text.split('\n')[0], d);
    busy = false;
  }
  let t: number | undefined;
  $effect(() => { void text; clearTimeout(t); t = window.setTimeout(run, 250); });
  const best = $derived(fits[0]);
  const unknown = $derived(best ? best.line.words.filter((w) => w.source === 'unknown').map((w) => w.bare) : []);
</script>

<h2>Примерка строки</h2>
<p class="lead">Напишите или вставьте строку — программа приложит её ко всем пяти размерам и покажет, где ударения совпадают со схемой, а где ломают её. Для целого стихотворения есть <button class="link" onclick={() => (app.view = 'rhythm')}>лаборатория ритма</button>.</p>

<div class="card">
  <input class="input big-input" bind:value={text} placeholder="Ваша строка" aria-label="Строка для примерки" />
  <div class="samples">{#each SAMPLES as s}<button class="chip" onclick={() => (text = s)}>{s}</button>{/each}</div>
  {#if unknown.length}<div class="muted small">Нет в словаре: {unknown.join(', ')}. Поставьте ударение знаком ́ (в редакторе — Ctrl+') или апострофом после гласной.</div>{/if}
</div>

{#if best}
  <div class="card">
    <div class="verdict">
      {#if best.ok}<b>Подходит: {best.name} {best.feet}-стопный</b>{:else}<b>Ближе всего: {best.name}</b><span class="muted">, но со сбоями ({best.viol.length})</span>{/if}
      {#if fits[1] && fits[1].ok && best.ok}<span class="muted"> · также ложится в {fits[1].name.toLowerCase()} — нужен контекст других строк</span>{/if}
    </div>
    <div class="example"><Verse line={best.line} cells={best.cells} showScheme big /></div>
  </div>

  <div class="table" role="table" aria-label="Примерка ко всем размерам">
    {#each fits as f, i}
      <div class="tr" role="row" class:best={i === 0}>
        <div class="name" role="cell"><b>{f.name}</b><span class="mono">{f.scheme}</span></div>
        <div role="cell"><Cells cells={f.cells} size={11} /></div>
        <div role="cell" class="res">{#if f.ok}<span class="good">✓ {f.feet} стоп{f.feet === 1 ? 'а' : f.feet < 5 ? 'ы' : ''}</span>{:else}<span class="bad">сбоев: {f.viol.length}</span>{/if}</div>
      </div>
    {/each}
  </div>
  <p class="muted small legend">Заливка цветом акцента — ударение на сильном месте, контур — сильное место без ударения (пиррихий), второй цвет — ударение на слабом месте (сбой).</p>
{:else if busy}<div class="muted">Анализ…</div>{/if}

<Quiz items={QUIZ.try} />

<style>
  h2 { margin: 0 0 6px; font-size: 22px; }
  .lead { margin: 0 0 18px; color: var(--muted); line-height: 1.55; max-width: 720px; }
  .card { padding: 18px 20px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); margin-bottom: 14px; display: flex; flex-direction: column; gap: 12px; }
  .big-input { font-family: var(--font); font-size: 20px; min-height: 46px; }
  .samples { display: flex; flex-wrap: wrap; gap: 6px; }
  .small { font-size: 12px; }
  .verdict { font-size: 15px; }
  .table { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: calc(var(--r) + 4px); overflow: hidden; background: var(--panel); }
  .tr { display: grid; grid-template-columns: 180px 1fr 120px; gap: 12px; align-items: center; padding: 10px 16px; border-top: 1px solid var(--line); }
  .tr:first-child { border-top: 0; }
  .tr.best { background: var(--acc-soft); }
  .name { display: flex; gap: 10px; align-items: baseline; }
  .mono { font-family: var(--mono); color: var(--acc); font-size: 12px; }
  .res { text-align: right; font-size: 13px; }
  .good { color: var(--acc); font-weight: 700; }
  .bad { color: var(--acc2); }
  .legend { margin-top: 10px; }
</style>
