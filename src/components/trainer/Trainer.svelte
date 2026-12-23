<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from '../../lib/state.svelte';
  import * as api from '../../lib/api';
  import { fitLine, rhymeKind, wordTail, wordKey, LEVEL_RU, METERS, type Fit } from '../../lib/analysis';
  import { buildCorpus, pick, RHYME_TARGETS, type LineTask, type MeterTask } from '../../lib/corpus';
  import Verse from '../Verse.svelte';
  import Cells from '../Cells.svelte';

  type Mode = 'meter' | 'rhyme' | 'line';
  let mode = $state<Mode>('meter');
  let corpus = $state<{ meter: MeterTask[]; line: LineTask[] } | null>(null);
  let loadError = $state('');
  const st = $derived(app.settings.trainer);

  onMount(async () => {
    try { corpus = await buildCorpus((t) => app.ensureWords(t)); nextMeter(); nextLine(); }
    catch (e) { loadError = String(e); }
  });

  // ---------- Определи размер ----------
  let mt = $state<MeterTask | null>(null);
  let pickKey = $state<string | null>(null);
  let pickFeet = $state<number | null>(null);
  let mDone = $state(false);
  let mFit = $state<Fit | null>(null);
  let hint = $state(false);
  function nextMeter() {
    if (!corpus?.meter.length) return;
    let t = pick(corpus.meter); if (mt && corpus.meter.length > 1) while (t.text === mt.text) t = pick(corpus.meter);
    mt = t; pickKey = null; pickFeet = null; mDone = false; hint = false;
    mFit = fitLine(t.text, app.stressDict, t.key);
  }
  function checkMeter() {
    if (!mt || !pickKey || !pickFeet) return;
    mDone = true;
    const ok = pickKey === mt.key && pickFeet === mt.feet;
    app.stats((s) => { s.meter.total++; if (ok) { s.meter.right++; s.meter.streak++; s.meter.best = Math.max(s.meter.best, s.meter.streak); } else s.meter.streak = 0; });
  }
  const meterOk = $derived(mt && mDone ? pickKey === mt.key && pickFeet === mt.feet : false);

  // ---------- Подбери рифму ----------
  let target = $state('');
  let targetTail = $state('');
  let left = $state(0);
  let running = $state(false);
  let guess = $state('');
  let found = $state<{ w: string; pts: number; note: string }[]>([]);
  let ideas = $state<string[]>([]);
  let rTimer: number | undefined;
  const rScore = $derived(found.reduce((s, f) => s + f.pts, 0));
  async function startRhyme() {
    target = pick(RHYME_TARGETS);
    const d = await app.ensureWords(target);
    targetTail = wordTail(target, d);
    found = []; ideas = []; guess = ''; left = 60; running = true;
    clearInterval(rTimer);
    rTimer = window.setInterval(() => { left--; if (left <= 0) finishRhyme(); }, 1000);
  }
  async function finishRhyme() {
    clearInterval(rTimer); running = false; left = 0;
    const score = rScore, n = found.filter((f) => f.pts > 0).length;
    app.stats((s) => { s.rhyme.games++; s.rhyme.best = Math.max(s.rhyme.best, score); s.rhyme.words += n; });
    try {
      // Подсказки — только точные и приблизительные рифмы из индекса окончаний, без самого слова
      const r = await api.exactRhymes(target, null, 60);
      const have = new Set([target, ...found.map((f) => f.w)]);
      ideas = r.filter((x) => !have.has(x.word)).map((x) => ({ x, k: rhymeKind(targetTail, wordKey(x.word, x.stress)) }))
        .filter((o) => o.k === 'exact' || o.k === 'approx').map((o) => o.x.word).slice(0, 16);
    } catch { ideas = []; }
  }
  async function submitGuess() {
    const raw = guess.trim().toLowerCase().replace(/'/g, '\u0301');
    guess = '';
    if (!raw || !running) return;
    const bare = raw.replace(/\u0301/g, '');
    if (bare === target) { found = [{ w: bare, pts: 0, note: 'это само слово' }, ...found]; return; }
    if (found.some((f) => f.w === bare)) return;
    const d = await app.ensureWords(raw);
    const tail = wordTail(raw, d);
    if (!tail) { found = [{ w: bare, pts: 0, note: 'нет в словаре — поставьте ударение: «сло\'во»' }, ...found]; return; }
    const k = rhymeKind(targetTail, tail);
    const pts = k === 'exact' ? 2 : k ? 1 : 0;
    found = [{ w: bare, pts, note: k ? LEVEL_RU[k] : 'не рифмуется' }, ...found];
  }

  // ---------- Допиши строку ----------
  let lt = $state<LineTask | null>(null);
  let given = $state<Fit | null>(null);
  let answer = $state('');
  let lRes = $state<{ fit: Fit; meter: boolean; feet: boolean; rhyme: ReturnType<typeof rhymeKind> } | null>(null);
  let reveal = $state(false);
  function nextLine() {
    if (!corpus?.line.length) return;
    lt = pick(corpus.line); answer = ''; lRes = null; reveal = false;
    given = fitLine(lt.given, app.stressDict, lt.key);
  }
  async function checkLine() {
    if (!lt || !given || !answer.trim()) return;
    const d = await app.ensureWords(answer);
    const fit = fitLine(answer.replace(/'/g, '\u0301'), d, lt.key);
    const res = { fit, meter: fit.ok, feet: fit.feet === lt.feet, rhyme: rhymeKind(given.tail, fit.tail) };
    lRes = res;
    const ok = res.meter && res.feet && res.rhyme !== null;
    app.stats((s) => { s.line.total++; if (ok) s.line.right++; });
  }
  const NAMES: Record<string, string> = { 'М': 'мужское', 'Ж': 'женское', 'Д': 'дактилическое', 'Г': 'гипердактилическое' };
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) + '%' : '—');
</script>

<div class="trainer scroll">
  <div class="inner">
    <div class="top">
      <button class="back" onclick={() => (app.view = 'editor')}>← К редактору</button>
      <h2>Тренажёр</h2>
    </div>

    <div class="tabs" role="tablist" aria-label="Упражнение">
      <button role="tab" aria-selected={mode === 'meter'} class:on={mode === 'meter'} onclick={() => (mode = 'meter')}>
        <b>Определи размер</b><span class="muted">верно {st.meter.right} из {st.meter.total} · серия {st.meter.streak} (рекорд {st.meter.best})</span></button>
      <button role="tab" aria-selected={mode === 'rhyme'} class:on={mode === 'rhyme'} onclick={() => (mode = 'rhyme')}>
        <b>Рифма на время</b><span class="muted">рекорд {st.rhyme.best} очк. · игр {st.rhyme.games}</span></button>
      <button role="tab" aria-selected={mode === 'line'} class:on={mode === 'line'} onclick={() => (mode = 'line')}>
        <b>Допиши строку</b><span class="muted">удачно {st.line.right} из {st.line.total} ({pct(st.line.right, st.line.total)})</span></button>
    </div>

    {#if loadError}<div class="card">Не удалось подготовить упражнения: {loadError}</div>
    {:else if !corpus}<div class="card muted">Готовлю упражнения из классики…</div>
    {:else if mode === 'meter' && mt && mFit}
      <div class="card">
        <div class="muted small">Определите размер и число стоп этой строки</div>
        <div class="task">
          {#if mDone || hint}<Verse line={mFit.line} cells={mFit.cells} showScheme={mDone} big />{:else}<span class="plain">{mt.text.replace(/\u0301/g, '')}</span>{/if}
        </div>
        <div class="label">Стопа</div>
        <div class="opts">
          {#each METERS as m}
            <button class="opt" disabled={mDone} aria-pressed={pickKey === m.key}
              class:right={mDone && m.key === mt.key} class:wrong={mDone && pickKey === m.key && m.key !== mt.key}
              onclick={() => (pickKey = m.key)}>{m.name} <span class="mono">{m.scheme}</span></button>
          {/each}
        </div>
        <div class="label">Стоп в строке</div>
        <div class="opts">
          {#each [2, 3, 4, 5, 6] as f}
            <button class="opt num" disabled={mDone} aria-pressed={pickFeet === f}
              class:right={mDone && f === mt.feet} class:wrong={mDone && pickFeet === f && f !== mt.feet}
              onclick={() => (pickFeet = f)}>{f}</button>
          {/each}
        </div>
        {#if !mDone}
          <div class="actions">
            <button class="btn-primary" disabled={!pickKey || !pickFeet} onclick={checkMeter}>Проверить</button>
            {#if !hint}<button class="btn-ghost" onclick={() => (hint = true)}>Подсказка: показать ударения</button>{/if}
          </div>
        {:else}
          <div class="verdict" class:ok={meterOk}>
            {meterOk ? 'Верно!' : 'Не совсем.'} Это {mt.name.toLowerCase()} {mt.feet}-стопный: ударения на {mFit.cells.map((c, i) => (c === 'stress' || c === 'mono' ? i + 1 : 0)).filter(Boolean).join(', ')}-м слогах, схема {METERS.find((m) => m.key === mt!.key)?.scheme}.
          </div>
          <div class="muted small">{mt.poem}</div>
          <div class="actions"><button class="btn-primary" onclick={nextMeter}>Следующая строка →</button>
            <button class="btn-ghost" onclick={() => { app.bookSection = 'feet'; app.view = 'book'; }}>Повторить теорию</button></div>
        {/if}
      </div>

    {:else if mode === 'rhyme'}
      <div class="card">
        {#if !running && !target}
          <div class="lead">За 60 секунд подберите как можно больше рифм к слову. Точная рифма — 2 очка, неточная — 1. Ударение в незнакомом слове ставьте апострофом: «сло'во».</div>
          <div class="actions"><button class="btn-primary" onclick={startRhyme}>Начать</button></div>
        {:else}
          <div class="rhead">
            <div class="target">{target}</div>
            <div class="timer" class:low={running && left <= 10}>{running ? left + ' с' : 'Время!'}</div>
            <div class="score"><b>{rScore}</b> <span class="muted">очк.</span></div>
          </div>
          {#if running}
            <form class="row" onsubmit={(e) => { e.preventDefault(); submitGuess(); }}>
              <!-- svelte-ignore a11y_autofocus -->
              <input class="input big-input" bind:value={guess} placeholder="рифма и Enter" aria-label="Рифма" autofocus />
              <button class="btn-ghost" type="button" onclick={finishRhyme}>Закончить</button>
            </form>
          {/if}
          <div class="found">
            {#each found as f}<span class="fw" class:p2={f.pts === 2} class:p1={f.pts === 1} class:p0={f.pts === 0} title={f.note}>{f.w}<small>{f.pts ? '+' + f.pts : f.note}</small></span>{/each}
          </div>
          {#if !running}
            <div class="verdict ok">Итог: {rScore} очк. {rScore > 0 && rScore >= st.rhyme.best ? '— новый рекорд!' : ''}</div>
            {#if ideas.length}<div class="muted small">Ещё можно было: {ideas.join(', ')}</div>{/if}
            <div class="actions"><button class="btn-primary" onclick={startRhyme}>Ещё раунд</button></div>
          {/if}
        {/if}
      </div>

    {:else if mode === 'line' && lt && given}
      <div class="card">
        <div class="muted small">Допишите строку, которая рифмуется с данной и написана тем же размером</div>
        <div class="task"><Verse line={given.line} cells={given.cells} showScheme big /></div>
        <div class="req">
          <span><b>Размер:</b> {lt.name.toLowerCase()} {lt.feet}-стопный</span>
          <span><b>Схема:</b> <Cells cells={given.cells} size={9} /></span>
          <span><b>Окончание:</b> {NAMES[lt.end] ?? '—'}</span>
        </div>
        <form class="row" onsubmit={(e) => { e.preventDefault(); checkLine(); }}>
          <input class="input big-input" bind:value={answer} placeholder="Ваша строка" aria-label="Ваша строка" />
          <button class="btn-primary" type="submit">Проверить</button>
        </form>
        {#if lRes}
          <div class="task"><Verse line={lRes.fit.line} cells={lRes.fit.cells} showScheme big /></div>
          <div class="checks">
            <span class:good={lRes.meter} class:bad={!lRes.meter}>{lRes.meter ? '✓' : '✗'} {lt.name.toLowerCase()}{lRes.meter ? '' : ': ударения на слабых местах'}</span>
            <span class:good={lRes.feet} class:bad={!lRes.feet}>{lRes.feet ? '✓' : '✗'} стоп: {lRes.fit.feet} из {lt.feet}</span>
            <span class:good={lRes.rhyme !== null} class:bad={lRes.rhyme === null}>{lRes.rhyme ? '✓ ' + LEVEL_RU[lRes.rhyme] + ' рифма' : '✗ нет рифмы'}</span>
          </div>
          {#if lRes.fit.line.words.some((w) => w.source === 'unknown')}<div class="muted small">Есть слова не из словаря — поставьте в них ударение апострофом, иначе проверка неточна.</div>{/if}
        {/if}
        <div class="actions">
          <button class="btn-ghost" onclick={() => (reveal = !reveal)}>{reveal ? 'Скрыть' : 'Как у автора'}</button>
          <button class="btn-primary" onclick={nextLine}>Другая строка →</button>
        </div>
        {#if reveal}<div class="author"><span class="plain">{lt.answer}</span><span class="muted small">{lt.poem}</span></div>{/if}
      </div>
    {/if}
  </div>
</div>

<style>
  .trainer { flex: 1; min-width: 0; overflow-y: auto; background: var(--bg); }
  .inner { max-width: 880px; margin: 0 auto; padding: 22px 32px 60px; }
  .top { display: flex; align-items: baseline; gap: 16px; margin-bottom: 14px; }
  .top h2 { margin: 0; font-size: 22px; }
  .back { border: 0; background: none; color: var(--acc); font-weight: 600; padding: 4px 0; }
  .tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin-bottom: 14px; }
  .tabs button { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; padding: 12px 14px; border-radius: calc(var(--r) + 2px); border: 1px solid var(--line); background: var(--panel); color: var(--text); text-align: left; font-size: 13px; }
  .tabs button span { font-size: 11px; }
  .tabs button.on { border-color: var(--acc); background: var(--acc-soft); }
  .card { padding: 20px 22px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); display: flex; flex-direction: column; gap: 14px; }
  .small { font-size: 12px; }
  .lead { line-height: 1.55; }
  .task { padding: 6px 0; }
  .plain { font-family: var(--font); font-size: 24px; }
  .label { font-size: 11px; font-weight: 600; color: var(--muted); margin-bottom: -6px; }
  .opts { display: flex; flex-wrap: wrap; gap: 6px; }
  .opt { padding: 8px 12px; min-height: 38px; border-radius: var(--r); border: 1px solid var(--line); background: var(--bg); color: var(--text); font-size: 13px; }
  .opt.num { min-width: 44px; }
  .opt .mono { font-family: var(--mono); color: var(--acc); font-size: 11px; margin-left: 4px; }
  .opt[aria-pressed='true'] { border-color: var(--acc); background: var(--acc-soft); font-weight: 700; }
  .opt.right { border-color: var(--acc); background: var(--acc); color: var(--on-acc); }
  .opt.right .mono { color: inherit; }
  .opt.wrong { border-color: var(--acc2); background: var(--acc2-soft); }
  .opt:disabled { cursor: default; }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .verdict { font-size: 15px; line-height: 1.5; color: var(--acc2); }
  .verdict.ok { color: var(--acc); font-weight: 600; }
  .rhead { display: flex; align-items: center; gap: 20px; }
  .target { font-family: var(--font); font-size: 30px; font-weight: 700; flex: 1; }
  .timer { font-family: var(--mono); font-size: 22px; font-weight: 700; }
  .timer.low { color: var(--acc2); }
  .score b { font-size: 22px; }
  .row { display: flex; gap: 8px; }
  .big-input { font-family: var(--font); font-size: 18px; min-height: 44px; }
  .found { display: flex; flex-wrap: wrap; gap: 6px; }
  .fw { display: inline-flex; align-items: baseline; gap: 6px; padding: 6px 10px; border-radius: 999px; border: 1px solid var(--line); font-family: var(--font); font-size: 15px; }
  .fw small { font-family: var(--ui); font-size: 11px; color: var(--muted); }
  .fw.p2 { border-color: var(--acc); background: var(--acc-soft); }
  .fw.p1 { border-color: var(--acc); }
  .fw.p0 { opacity: .6; text-decoration: line-through; }
  .req { display: flex; flex-wrap: wrap; gap: 18px; font-size: 13px; align-items: center; }
  .req span { display: inline-flex; gap: 6px; align-items: center; }
  .checks { display: flex; flex-wrap: wrap; gap: 16px; font-size: 14px; }
  .good { color: var(--acc); font-weight: 600; }
  .bad { color: var(--acc2); font-weight: 600; }
  .author { display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; border-radius: var(--r); background: var(--bg); }
</style>
