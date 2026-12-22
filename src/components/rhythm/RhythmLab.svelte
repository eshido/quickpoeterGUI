<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import { fitLine, profileOf, verseKind, METERS, type Fit, type Profile } from '../../lib/analysis';
  import Verse from '../Verse.svelte';

  const SAMPLE = 'Мороз и солнце; день чудесный!\nЕще ты дремлешь, друг прелестный —\nПора, красавица, проснись:';
  let text = $state(app.text.trim() ? app.text : SAMPLE);
  let choice = $state('auto');
  let busy = $state(false);
  let rows = $state<{ text: string; fits: Fit[]; prof: Profile }[]>([]);

  async function run() {
    busy = true;
    const d = await app.ensureWords(text);
    rows = text.split('\n').filter((l) => l.trim()).map((l) => ({ text: l, fits: METERS.map((m) => fitLine(l, d, m.key)), prof: profileOf(l, d) }));
    busy = false;
  }
  let t: number | undefined;
  $effect(() => { void text; clearTimeout(t); t = window.setTimeout(run, 300); });

  const ranking = $derived(METERS.map((m, mi) => {
    const fs = rows.map((r) => r.fits[mi]);
    const cost = fs.reduce((s, f) => s + f.cost, 0);
    const ok = fs.filter((f) => f.ok).length;
    const feet = fs.filter((f) => f.ok).map((f) => f.feet);
    const fr = feet.length ? (Math.min(...feet) === Math.max(...feet) ? String(feet[0]) : `${Math.min(...feet)}–${Math.max(...feet)}`) : '—';
    return { key: m.key, name: m.name, scheme: m.scheme, mi, cost, ok, feet: fr };
  }).sort((a, b) => a.cost - b.cost));
  const auto = $derived(ranking[0]);
  const classical = $derived(!!auto && rows.length > 0 && auto.ok / rows.length >= 0.6);
  const shown = $derived(choice === 'auto' ? auto : ranking.find((r) => r.key === choice));
  const kind = $derived(verseKind(rows.map((r) => r.prof)));
  const stressCounts = $derived.by(() => {
    const c = rows.map((r) => r.prof.stresses.length);
    return c.length ? (Math.min(...c) === Math.max(...c) ? String(c[0]) : `${Math.min(...c)}–${Math.max(...c)}`) : '—';
  });
</script>

<div class="lab scroll">
  <div class="inner">
    <div class="top">
      <button class="back" onclick={() => (app.view = 'editor')}>← К редактору</button>
      <h2>Лаборатория ритма</h2>
    </div>
    <p class="lead">Вставьте строфу или всё стихотворение. Программа приложит каждую строку к пяти классическим размерам, а если текст в них не укладывается — опишет его ритм по интервалам между ударениями.</p>

    <div class="card">
      <textarea class="ta" bind:value={text} rows="6" spellcheck="false" aria-label="Текст для разбора ритма"></textarea>
      <div class="row">
        <button class="btn-ghost" onclick={() => (text = app.text)} disabled={!app.text.trim()}>Взять текст из редактора</button>
        <span class="muted small">{busy ? 'Анализ…' : `${rows.length} строк`}</span>
      </div>
    </div>

    {#if rows.length}
      <div class="summary">
        <div class="card stat">
          <span class="muted small">Классический размер</span>
          {#if classical}<b class="big">{auto.name} {auto.feet}-стопный</b><span class="muted small">{auto.ok} из {rows.length} строк без сбоев</span>
          {:else}<b class="big">не определяется</b><span class="muted small">лучший вариант — {auto.name.toLowerCase()}, но без сбоев только {auto.ok} из {rows.length}</span>{/if}
        </div>
        <div class="card stat">
          <span class="muted small">Тип ритма по интервалам</span>
          <b class="big">{kind.name}</b>
          <span class="muted small">{kind.desc}</span>
        </div>
        <div class="card stat">
          <span class="muted small">Ударений в строке</span>
          <b class="big">{stressCounts}</b>
          <span class="muted small">Для дольника и тактовика важно, чтобы оно было постоянным.</span>
        </div>
      </div>

      <div class="table" role="table" aria-label="Размеры для всего текста">
        {#each ranking as r, i}
          <button class="tr" role="row" class:best={i === 0} class:on={shown?.key === r.key} onclick={() => (choice = r.key)}>
            <span role="cell"><b>{r.name}</b> <span class="mono">{r.scheme}</span></span>
            <span role="cell" class="bar"><span class="fill" style:width="{(r.ok / rows.length) * 100}%"></span></span>
            <span role="cell" class="muted">{r.ok}/{rows.length} без сбоев · стоп {r.feet}</span>
          </button>
        {/each}
      </div>
      <div class="row"><span class="muted small">Строки ниже показаны в размере:</span>
        <div class="seg" role="group" aria-label="Размер для показа">
          <button aria-pressed={choice === 'auto'} onclick={() => (choice = 'auto')}>Авто</button>
          {#each METERS as m}<button aria-pressed={choice === m.key} onclick={() => (choice = m.key)}>{m.name}</button>{/each}
        </div>
      </div>

      <div class="lines">
        {#each rows as r, i}
          {@const f = r.fits[shown?.mi ?? 0]}
          <div class="ln">
            <span class="n">{i + 1}</span>
            <div class="body">
              <Verse line={f.line} cells={f.cells} showScheme />
              <div class="meta">
                <span>{f.line.syls.length} сл.</span>
                <span>ударений {r.prof.stresses.length}</span>
                <span title="Безударных слогов между ударениями">интервалы {r.prof.intervals.join('·') || '—'}</span>
                <span class:good={f.ok} class:bad={!f.ok}>{f.ok ? `✓ ${f.feet} стоп` : `сбоев ${f.viol.length}`}</span>
                {#if f.line.words.some((w) => w.source === 'unknown')}<span class="bad">есть слова не из словаря</span>{/if}
              </div>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .lab { flex: 1; min-width: 0; overflow-y: auto; background: var(--bg); }
  .inner { max-width: 1100px; margin: 0 auto; padding: 22px 32px 60px; }
  .top { display: flex; align-items: baseline; gap: 16px; }
  .top h2 { margin: 0; font-size: 22px; }
  .back { border: 0; background: none; color: var(--acc); font-weight: 600; padding: 4px 0; }
  .lead { color: var(--muted); line-height: 1.55; max-width: 760px; }
  .card { padding: 16px 18px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px; }
  .ta { width: 100%; resize: vertical; min-height: 120px; padding: 10px 12px; border-radius: var(--r); border: 1px solid var(--line); background: var(--bg); color: var(--text); font-family: var(--font); font-size: 17px; line-height: 1.5; outline-color: var(--acc); }
  .row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
  .small { font-size: 12px; }
  .summary { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
  .stat { gap: 6px; }
  .big { font-size: 17px; }
  .table { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: calc(var(--r) + 4px); overflow: hidden; background: var(--panel); margin-bottom: 12px; }
  .tr { display: grid; grid-template-columns: 200px 1fr 220px; gap: 14px; align-items: center; padding: 9px 16px; border: 0; border-top: 1px solid var(--line); background: transparent; color: var(--text); text-align: left; font-size: 13px; }
  .tr:first-child { border-top: 0; }
  .tr.on { background: var(--acc-soft); }
  .mono { font-family: var(--mono); color: var(--acc); font-size: 12px; }
  .bar { height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
  .fill { display: block; height: 100%; background: var(--acc); border-radius: 3px; }
  .seg { flex-wrap: wrap; }
  .lines { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: calc(var(--r) + 4px); background: var(--panel); }
  .ln { display: flex; gap: 12px; padding: 10px 16px; border-top: 1px solid var(--line); }
  .ln:first-child { border-top: 0; }
  .n { width: 22px; flex-shrink: 0; text-align: right; color: var(--muted); font-size: 12px; padding-top: 10px; }
  .body { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--muted); }
  .good { color: var(--acc); font-weight: 600; }
  .bad { color: var(--acc2); }
</style>
