<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import { VARIATIONS, QUIZ } from '../../lib/book';
  import { fitLine } from '../../lib/analysis';
  import Verse from '../Verse.svelte';
  import Cells from '../Cells.svelte';
  import Quiz from './Quiz.svelte';

  const pyr = $derived(fitLine(VARIATIONS.pyrrhic.text, app.stressDict, 'iamb'));
  const spo = $derived(fitLine(VARIATIONS.spondee.text, app.stressDict, 'iamb'));
  const ideal = ['weak', 'stress', 'weak', 'stress', 'weak', 'stress', 'weak', 'stress', 'weak'] as const;
</script>

<h2>Пиррихий и спондей</h2>
<p class="lead">Живая речь не укладывается в схему идеально. Отклонения — не ошибки, а приёмы, которые делают ритм выразительным.</p>

<div class="card">
  <div class="row"><b>Идеальный ямб 4-стопный</b><Cells cells={[...ideal]} size={12} /></div>
  <div class="row"><b>Пиррихий: ударение пропущено</b><Cells cells={pyr.cells} size={12} /></div>
  <div class="ex"><Verse line={pyr.line} cells={pyr.cells} showScheme big /></div>
  <div class="muted">{VARIATIONS.pyrrhic.desc}</div>
</div>

<div class="card">
  <div class="row"><b>Спондей: лишнее ударение</b><Cells cells={spo.cells} size={12} /></div>
  <div class="ex"><Verse line={spo.line} cells={spo.cells} showScheme big /></div>
  <div class="muted">{VARIATIONS.spondee.desc}</div>
  <div class="muted small">Редактор не считает такие односложные слова сбоем: они бывают и ударными, и безударными. Сбоем отмечается только ударение многосложного слова на слабом месте.</div>
</div>

<Quiz items={QUIZ.variations} />

<style>
  h2 { margin: 0 0 6px; font-size: 22px; }
  .lead { margin: 0 0 18px; color: var(--muted); line-height: 1.55; max-width: 720px; }
  .card { padding: 18px 20px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); margin-bottom: 14px; display: flex; flex-direction: column; gap: 12px; line-height: 1.55; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .small { font-size: 12px; }
</style>
