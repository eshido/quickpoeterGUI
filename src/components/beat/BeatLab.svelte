<script lang="ts">
  import { onDestroy } from 'svelte';
  import { app } from '../../lib/state.svelte';
  import { layoutText, PRESETS, TRACKS, STEPS, PICKUP, clonePattern, tapBpm, type BeatLine, type Track } from '../../lib/beat';
  import { Sequencer, preview, setVolume } from '../../lib/drums';
  import NumField from '../NumField.svelte';
  import Icon from '../Icon.svelte';

  const SAMPLE = 'Я пишу эти строки под стук в голове,\nКаждый слог как удар, каждый вдох на листе.\nЕсли ритм не идёт — я меняю слова,\nПока бочка и малый не скажут: «пора».';
  let text = $state(app.text.trim() ? app.text : SAMPLE);
  let lines = $state<BeatLine[]>([]);
  let cur = $state(-1); // глобальный шаг воспроизведения
  let playing = $state(false);
  let taps: number[] = [];

  const b = $derived(app.settings.beat);
  const save = (patch: Partial<typeof app.settings.beat>) => app.update({ beat: { ...app.settings.beat, ...patch } });

  const seq = new Sequencer(clonePattern(app.settings.beat.pattern));
  seq.onStep = (s) => (cur = s);
  onDestroy(() => seq.stop());

  // Раскладка пересчитывается при правке текста, ритма ударных и числа тактов
  let t: number | undefined;
  $effect(() => {
    const src = text, p = $state.snapshot(b.pattern), bars = b.bars;
    clearTimeout(t);
    t = window.setTimeout(async () => { const d = await app.ensureWords(src); lines = layoutText(src, d, p, bars); }, 250);
  });
  // Позиции строк в общем цикле: строка i начинается с шага offsets[i]
  const offsets = $derived.by(() => { let a = 0; return lines.map((l) => { const o = a; a += l.bars * STEPS; return o; }); });
  const total = $derived(lines.reduce((s, l) => s + l.bars * STEPS, 0) || STEPS);
  $effect(() => { seq.bpm = b.bpm; seq.metronome = b.metronome; seq.pattern = clonePattern($state.snapshot(b.pattern)); seq.totalSteps = total; setVolume(b.volume); });

  const localStep = $derived(cur < 0 ? -1 : cur % STEPS);

  function toggle(from = 0) {
    if (playing && from === 0) { seq.stop(); playing = false; return; }
    seq.start(from); playing = true;
  }
  function cell(track: Track, i: number) {
    const p = clonePattern(b.pattern);
    p[track][i] = !p[track][i];
    save({ pattern: p, preset: '' });
    if (p[track][i]) preview(track);
  }
  function usePreset(key: string) {
    const pr = PRESETS.find((x) => x.key === key)!;
    save({ preset: key, bpm: pr.bpm, pattern: clonePattern(pr.p) });
  }
  function tap() {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 2000) taps = [];
    taps.push(now);
    const v = tapBpm(taps);
    if (v) save({ bpm: v });
  }
  function key(e: KeyboardEvent) {
    const tag = (e.target as HTMLElement).tagName;
    if (e.code === 'Space' && tag !== 'TEXTAREA' && tag !== 'INPUT' && tag !== 'BUTTON') { e.preventDefault(); toggle(); }
  }
  const score = $derived.by(() => {
    const st = lines.reduce((s, l) => s + l.stresses, 0), h = lines.reduce((s, l) => s + l.hits, 0);
    return st ? Math.round((h / st) * 100) : 0;
  });
  const steps = (n: number) => Array.from({ length: n }, (_, i) => i);
</script>

<svelte:window onkeydown={key} />

<div class="lab scroll">
  <div class="inner">
    <div class="top">
      <button class="back" onclick={() => { seq.stop(); playing = false; app.view = 'editor'; }}>← К редактору</button>
      <h2>Бит</h2>
    </div>
    <p class="lead">Задайте темп и отбейте ритм. Программа разложит каждую строку на 16 долей такта и постарается поставить ударные слоги на сильные доли — туда, где бочка и малый. Пробел — старт и стоп, клик по строке — играть с неё.</p>

    <div class="card transport">
      <button class="btn-primary play" onclick={() => toggle()} aria-label={playing ? 'Стоп' : 'Играть'}>
        <Icon name={playing ? 'stop' : 'play'} size={14} stroke={2} />{playing ? 'Стоп' : 'Играть'}
      </button>
      <div class="nf"><NumField label="Темп" icon="nBpm" value={b.bpm} min={50} max={200} step={1} unit="BPM" onchange={(v) => save({ bpm: v })} /></div>
      <button class="btn-ghost" onclick={tap} title="Нажимайте в такт музыке 4 раза и больше">Отстучать темп</button>
      <div class="nf"><NumField label="Громкость" icon="nVol" value={Math.round(b.volume * 100)} min={0} max={100} step={5} unit="%" onchange={(v) => save({ volume: v / 100 })} /></div>
      <button class="chip" aria-pressed={b.metronome} onclick={() => save({ metronome: !b.metronome })}>Метроном</button>
      <div class="seg" role="group" aria-label="Тактов на строку">
        <button aria-pressed={b.bars === 0} onclick={() => save({ bars: 0 })}>Авто</button>
        <button aria-pressed={b.bars === 1} onclick={() => save({ bars: 1 })}>1 такт</button>
        <button aria-pressed={b.bars === 2} onclick={() => save({ bars: 2 })}>2 такта</button>
      </div>
    </div>

    <div class="card">
      <div class="row">
        <b>Ударные</b>
        <div class="seg presets" role="group" aria-label="Готовые ритмы">
          {#each PRESETS as p}<button aria-pressed={b.preset === p.key} onclick={() => usePreset(p.key)}>{p.name}</button>{/each}
        </div>
      </div>
      <div class="seq" style:--n={STEPS}>
        <span></span>
        {#each steps(STEPS) as i}<span class="num" class:beat={i % 4 === 0}>{i % 4 === 0 ? i / 4 + 1 : '·'}</span>{/each}
        {#each TRACKS as tr}
          <button class="tname" onclick={() => preview(tr.key)} title="Послушать">{tr.name}</button>
          {#each steps(STEPS) as i}
            <button class="pad" class:on={b.pattern[tr.key][i]} class:beat={i % 4 === 0} class:now={localStep === i}
              aria-label="{tr.name}, доля {i + 1}" aria-pressed={b.pattern[tr.key][i]} onclick={() => cell(tr.key, i)}></button>
          {/each}
        {/each}
      </div>
    </div>

    <div class="card">
      <textarea class="ta" bind:value={text} rows="5" spellcheck="false" aria-label="Текст под бит"></textarea>
      <div class="row">
        <button class="btn-ghost" onclick={() => (text = app.text)} disabled={!app.text.trim()}>Взять текст из редактора</button>
        {#if lines.length}<span class="muted small">{lines.length} строк · ударений на долях: <b class="good">{score}%</b></span>{/if}
      </div>
    </div>

    <div class="lines">
      {#each lines as l, li}
        {@const S = l.bars * STEPS}
        {@const rel = cur < 0 ? -999 : (cur - offsets[li] + total) % total}
        {@const at = rel < S ? rel : rel >= total - PICKUP ? rel - total : -999}
        <div class="ln" class:active={at >= 0}>
          <button class="lnum" onclick={() => toggle(offsets[li])} title="Играть с этой строки">{li + 1}</button>
          <div class="body">
            <div class="grid" style:--n={S + PICKUP}>
              {#each steps(S + PICKUP) as k}
                {@const st = k - PICKUP}
                {@const m = (st + STEPS) % STEPS}
                {@const syl = l.syls.find((x) => x.step === st)}
                <span class="g" class:pk={st < 0} class:beat={st % 4 === 0} class:bar={m === 0}
                  class:acc={b.pattern.kick[m] || b.pattern.snare[m]} class:now={at === st}>
                  {#if syl}<span class="syl" class:st={syl.stressed} class:off={syl.offBeat}>{syl.text}</span>{/if}
                </span>
              {/each}
            </div>
            <div class="meta">
              <span>{l.syls.length} слогов · {l.bars === 1 ? '1 такт' : '2 такта'}</span>
              <span>ударных на долях: {l.hits} из {l.stresses}</span>
              {#each l.hints as h}<span class="bad">{h}</span>{/each}
            </div>
          </div>
        </div>
      {/each}
    </div>
    <p class="muted small">Сильные доли (1, 2, 3, 4) отмечены линиями, толстая линия — начало такта, серые клетки слева — затакт (звучит в конце предыдущей строки). Точка над долей — удар бочки или малого. Красный слог — ударение, которое пришлось поставить между долями: попробуйте переставить слова или сменить ритм ударных.</p>
  </div>
</div>

<style>
  .lab { flex: 1; min-width: 0; overflow-y: auto; background: var(--bg); }
  .inner { max-width: 1100px; margin: 0 auto; padding: 22px 32px 60px; }
  .top { display: flex; align-items: baseline; gap: 16px; }
  .top h2 { margin: 0; font-size: 22px; }
  .back { border: 0; background: none; color: var(--acc); font-weight: 600; padding: 4px 0; }
  .lead { color: var(--muted); line-height: 1.55; max-width: 760px; }
  .card { padding: 14px 18px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px; }
  .transport { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 12px; }
  .play { display: inline-flex; align-items: center; gap: 8px; min-width: 104px; justify-content: center; }
  .nf { width: 150px; }
  .row { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
  .presets { flex: 0 1 auto; }
  .seg > button { white-space: nowrap; }
  .small { font-size: 12px; }
  .good { color: var(--acc); }
  .bad { color: var(--acc2); }
  .seq { display: grid; grid-template-columns: 70px repeat(var(--n), minmax(0, 1fr)); gap: 4px; align-items: center; }
  .num { text-align: center; font-size: 11px; color: var(--muted); }
  .num.beat { color: var(--text); font-weight: 700; }
  .tname { border: 0; background: none; color: var(--text); font-size: 12px; font-weight: 600; text-align: left; padding: 0; }
  .pad { height: 30px; border-radius: var(--r-in); border: 1px solid var(--line); background: var(--bg); padding: 0; }
  .pad.beat { background: color-mix(in srgb, var(--line) 45%, var(--bg)); }
  .pad.on { background: var(--acc); border-color: var(--acc); }
  .pad.now { box-shadow: 0 0 0 2px var(--text); }
  .ta { width: 100%; resize: vertical; min-height: 110px; padding: 10px 12px; border-radius: var(--r); border: 1px solid var(--line); background: var(--bg); color: var(--text); font-family: var(--font); font-size: 16px; line-height: 1.5; outline-color: var(--acc); }
  .lines { display: flex; flex-direction: column; border: 1px solid var(--line); border-radius: calc(var(--r) + 4px); background: var(--panel); margin-bottom: 10px; }
  .ln { display: flex; gap: 10px; padding: 10px 14px; border-top: 1px solid var(--line); }
  .ln:first-child { border-top: 0; }
  .ln.active { background: var(--acc-soft); }
  .lnum { width: 24px; flex-shrink: 0; border: 0; background: none; color: var(--muted); font-size: 12px; padding: 8px 0 0; text-align: right; }
  .lnum:hover { color: var(--acc); }
  .body { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 6px; overflow-x: auto; }
  .grid { display: grid; grid-template-columns: repeat(var(--n), minmax(30px, 1fr)); min-width: calc(var(--n) * 30px); }
  .g { position: relative; height: 34px; display: flex; align-items: center; border-left: 1px solid transparent; }
  .g.beat { border-left-color: var(--line); }
  .g.bar { border-left: 2px solid var(--muted); }
  .g.acc::before { content: ''; position: absolute; top: 1px; left: 3px; width: 4px; height: 4px; border-radius: 50%; background: var(--muted); }
  .g.pk { background: color-mix(in srgb, var(--line) 30%, transparent); }
  .g.now { background: color-mix(in srgb, var(--acc) 22%, transparent); }
  .syl { position: absolute; left: 3px; white-space: nowrap; font-family: var(--font); font-size: 15px; color: var(--text); z-index: 1; }
  .syl.st { color: var(--acc); font-weight: 700; }
  .syl.off { color: var(--acc2); text-decoration: underline wavy; text-underline-offset: 3px; }
  .meta { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--muted); }
</style>
