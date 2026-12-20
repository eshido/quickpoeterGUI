<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import { ENDS, QUIZ } from '../../lib/book';
  import { buildLine } from '../../lib/analysis';
  import Quiz from './Quiz.svelte';

  let word = $state('');
  let res = $state<{ end: string; syls: { t: string; st: boolean; tail: boolean }[] } | null>(null);
  const NAMES: Record<string, string> = { 'М': 'мужское', 'Ж': 'женское', 'Д': 'дактилическое', 'Г': 'гипердактилическое' };

  function split(text: string, d: Parameters<typeof buildLine>[1]) {
    const l = buildLine(text, d);
    const out: { t: string; st: boolean; tail: boolean }[] = [];
    // Делим слово на «слоги» по гласным: каждая гласная с согласными перед ней
    let prev = 0;
    l.syls.forEach((s, i) => {
      const next = i + 1 < l.syls.length ? l.syls[i + 1].pos : text.length;
      const end = i + 1 < l.syls.length ? s.pos + 1 + Math.max(0, Math.floor((next - s.pos - 1) / 2)) : text.length;
      out.push({ t: text.slice(prev, end), st: i === l.last, tail: l.last >= 0 && i > l.last });
      prev = end;
    });
    return { l, out };
  }
  async function check() {
    const w = word.trim().replace(/'/g, '\u0301');
    if (!w) { res = null; return; }
    const d = await app.ensureWords(w);
    const { l, out } = split(w, d);
    l.end = l.last < 0 ? '' : (['М', 'Ж', 'Д', 'Г'] as const)[Math.min(3, l.syls.length - 1 - l.last)];
    res = { end: l.end, syls: out };
  }
  const examples = $derived(ENDS.map((e) => ({ ...e, parts: split(e.word, app.stressDict).out })));
</script>

<h2>Окончания строк</h2>
<p class="lead">Окончание (клаузула) — сколько слогов идёт после последнего ударения в строке. От него зависит, как строка «закрывается», и с чем она может рифмоваться: женское окончание рифмуется с женским, мужское — с мужским.</p>

<div class="grid">
  {#each examples as e}
    <div class="card">
      <div class="row"><span class="letter">{e.k}</span><b>{e.name}</b></div>
      <div class="word">{#each e.parts as p}<span class="s" class:st={p.st} class:tail={p.tail}>{p.t.replace('\u0301', '')}</span>{/each}</div>
      <div class="muted small">{e.desc}</div>
    </div>
  {/each}
</div>

<div class="card">
  <b>Проверьте своё слово</b>
  <form class="row" onsubmit={(e) => { e.preventDefault(); check(); }}>
    <input class="input" bind:value={word} placeholder="например, «дорога»" aria-label="Слово" />
    <button class="btn-primary" type="submit">Показать</button>
  </form>
  {#if res}
    {#if res.end}
      <div class="word">{#each res.syls as p}<span class="s" class:st={p.st} class:tail={p.tail}>{p.t.replace('\u0301', '')}</span>{/each}</div>
      <div>В конце строки даст <b>{NAMES[res.end]}</b> окончание.</div>
    {:else}<div class="muted">Слова нет в словаре — поставьте ударение апострофом после гласной: «доро'га».</div>{/if}
  {/if}
</div>

<Quiz items={QUIZ.ends} />

<style>
  h2 { margin: 0 0 6px; font-size: 22px; }
  .lead { margin: 0 0 18px; color: var(--muted); line-height: 1.55; max-width: 720px; }
  .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
  .card { padding: 16px 18px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); display: flex; flex-direction: column; gap: 10px; margin-bottom: 0; }
  .grid + .card { margin-bottom: 14px; }
  .row { display: flex; gap: 10px; align-items: center; }
  .small { font-size: 12px; }
  .word { display: flex; gap: 3px; font-family: var(--font); font-size: 22px; }
  .s { padding: 2px 6px; border-radius: var(--r); border: 1px dashed var(--line); }
  .s.st { background: var(--acc); color: var(--on-acc); border-color: var(--acc); }
  .s.tail { background: var(--acc2-soft); border-color: var(--acc2); }
</style>
