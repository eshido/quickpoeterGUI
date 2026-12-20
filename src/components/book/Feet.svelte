<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import { FEET, QUIZ } from '../../lib/book';
  import { fitLine, METERS, type Fit } from '../../lib/analysis';
  import Verse from '../Verse.svelte';
  import Quiz from './Quiz.svelte';

  let key = $state('iamb');
  let feet = $state(4);
  let playing = $state(false);
  let beat = $state(-1);
  let exIdx = $state(0);
  let timer: number | undefined;
  let audio: AudioContext | null = null;

  const m = $derived(METERS.find((x) => x.key === key)!);
  const info = $derived(FEET[key]);
  // Схема на нужное число стоп: слоги стоп + безударный «хвост» для трёхсложных не добавляем — чистая схема
  const pattern = $derived.by(() => {
    const out: boolean[] = [];
    const len = m.off + (feet - 1) * m.period + 1;
    for (let i = 0; i < len; i++) out.push(i >= m.off && (i - m.off) % m.period === 0);
    return out;
  });
  const example = $derived(info.examples[exIdx % info.examples.length]);
  const fit = $derived<Fit>(fitLine(example.text, app.stressDict, key));

  function click(strong: boolean) {
    try {
      audio ??= new AudioContext();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = strong ? 880 : 520;
      g.gain.setValueAtTime(strong ? 0.25 : 0.08, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.12);
      o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.13);
    } catch { /* звук недоступен */ }
  }
  function stop() { clearInterval(timer); playing = false; beat = -1; }
  function play(target: 'scheme' | 'line') {
    stop();
    const seq = target === 'scheme' ? pattern : fit.cells.map((c) => c === 'stress' || c === 'mono' || c === 'viol');
    playing = true; let i = 0;
    const tick = () => {
      if (i >= seq.length) { stop(); return; }
      beat = target === 'scheme' ? i : 1000 + i;
      click(seq[i]); i++;
    };
    tick();
    timer = window.setInterval(tick, 360);
  }
  $effect(() => { void key; void feet; void exIdx; return () => stop(); });
</script>

<h2>Стопа и размер</h2>
<p class="lead">Стопа — повторяющаяся группа слогов с одним ударением. Размер стиха — какая стопа повторяется и сколько раз в строке (стопность).</p>

<div class="tabs" role="tablist" aria-label="Стопа">
  {#each METERS as x}
    <button role="tab" aria-selected={key === x.key} class:on={key === x.key} onclick={() => { key = x.key; exIdx = 0; }}>
      <b>{x.name}</b><span>{x.scheme}</span>
    </button>
  {/each}
</div>

<div class="card">
  <div class="row-between">
    <div><div class="big">{info.name} <span class="acc">{info.syll}</span></div><div class="muted">{info.desc}</div></div>
    <div class="stepper" role="group" aria-label="Стопность">
      <span class="muted small">Стоп</span>
      <button onclick={() => (feet = Math.max(1, feet - 1))} aria-label="Меньше стоп">−</button>
      <b>{feet}</b>
      <button onclick={() => (feet = Math.min(6, feet + 1))} aria-label="Больше стоп">+</button>
    </div>
  </div>

  <div class="scheme" aria-label="Схема: {info.name} {feet}-стопный">
    {#each pattern as strong, i}
      {#if i > 0 && i >= m.off && (i - m.off) % m.period === 0}<span class="bar" aria-hidden="true"></span>{/if}
      <span class="syl" class:strong class:beat={beat === i}>{strong ? 'ТА' : 'та'}</span>
    {/each}
  </div>
  <div class="row-gap">
    <button class="btn-primary" onclick={() => (playing && beat < 1000 ? stop() : play('scheme'))}>{playing && beat < 1000 ? '■ Стоп' : '▶ Простучать схему'}</button>
    <span class="muted small">{info.name} {feet}-стопный: {pattern.length} слогов, ударения на {pattern.map((s, i) => (s ? i + 1 : 0)).filter(Boolean).join(', ')}-м.</span>
  </div>
  <p class="feel">{info.feel}</p>
</div>

<div class="card">
  <div class="row-between"><b>Как это звучит у классиков</b>
    {#if info.examples.length > 1}<button class="link" onclick={() => (exIdx = (exIdx + 1) % info.examples.length)}>Другой пример →</button>{/if}
  </div>
  <div class="example"><Verse line={fit.line} cells={fit.cells} showScheme big active={beat >= 1000 ? beat - 1000 : -1} /></div>
  <div class="muted small">{example.author}</div>
  <div class="row-gap">
    <button class="btn-ghost" onclick={() => (playing && beat >= 1000 ? stop() : play('line'))}>{playing && beat >= 1000 ? '■ Стоп' : '▶ Прочитать по слогам'}</button>
    <span class="muted small">Точки под гласными: заливка — ударение, контур — сильное место без ударения.</span>
  </div>
</div>

<Quiz items={QUIZ.feet} />

<style>
  h2 { margin: 0 0 6px; font-size: 22px; }
  .lead { margin: 0 0 18px; color: var(--muted); line-height: 1.55; max-width: 720px; }
  .tabs { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; margin-bottom: 14px; }
  .tabs button { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; padding: 10px 12px; border-radius: calc(var(--r) + 2px); border: 1px solid var(--line); background: var(--panel); color: var(--text); text-align: left; }
  .tabs button span { font-family: var(--mono); color: var(--acc); font-size: 12px; }
  .tabs button.on { border-color: var(--acc); background: var(--acc-soft); }
  .card { padding: 18px 20px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); margin-bottom: 14px; display: flex; flex-direction: column; gap: 14px; }
  .row-between { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .row-gap { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .big { font-size: 20px; font-weight: 700; }
  .acc { color: var(--acc); font-family: var(--mono); font-size: 15px; margin-left: 6px; }
  .small { font-size: 12px; }
  .stepper { display: flex; align-items: center; gap: 8px; }
  .stepper button { width: 32px; height: 32px; border-radius: var(--r); border: 1px solid var(--line); background: var(--bg); font-size: 16px; color: var(--text); }
  .stepper b { min-width: 16px; text-align: center; font-size: 16px; }
  .scheme { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 6px 0; }
  .syl { min-width: 44px; height: 40px; display: inline-flex; align-items: center; justify-content: center; border-radius: var(--r); border: 1px solid var(--line); background: var(--bg); color: var(--muted); font-weight: 600; transition: transform .1s, background .1s; }
  .syl.strong { background: var(--acc-soft); border-color: var(--acc); color: var(--acc); font-weight: 800; }
  .syl.beat { transform: scale(1.15); box-shadow: 0 0 0 2px var(--acc); }
  .bar { width: 1px; height: 28px; background: var(--line); margin: 0 2px; }
  .feel { margin: 0; line-height: 1.55; }
  .example { padding: 4px 0; }
</style>
