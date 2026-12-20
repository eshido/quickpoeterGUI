<script lang="ts">
  import { app } from '../../lib/state.svelte';
  const poem = $derived(app.poem);
  const content = $derived(poem.lines.filter((l) => !l.blank));
  const sylRange = $derived.by(() => {
    const s = content.map((l) => l.syls.length).filter((n) => n > 0);
    if (!s.length) return '—';
    const a = Math.min(...s), b = Math.max(...s);
    return a === b ? String(a) : `${a}–${b}`;
  });
  const ASSON: Record<string, string> = { 'о': '#E4703A', 'ё': '#E4703A', 'а': '#D99A1E', 'я': '#D99A1E', 'э': '#7BAA3A', 'е': '#7BAA3A', 'у': '#3A9AD9', 'ю': '#3A9AD9', 'и': '#2EB38A', 'ы': '#A66CE0' };
  const vowels = $derived.by(() => {
    const c = new Map<string, number>();
    for (const l of poem.lines) for (const s of l.syls) if (s.kind === 'P') { const ch = l.text[s.pos].toLowerCase(); c.set(ch, (c.get(ch) ?? 0) + 1); }
    const arr = [...c.entries()].sort((a, b) => b[1] - a[1]);
    const max = arr[0]?.[1] ?? 1;
    return arr.map(([k, v]) => ({ k: k.toUpperCase(), v, w: Math.round((v / max) * 100), color: ASSON[k] ?? 'var(--acc)' }));
  });
  const repeats = $derived.by(() => {
    const c = new Map<string, number>();
    for (const l of poem.lines) for (const w of l.words) if (w.bare.length > 2) c.set(w.bare, (c.get(w.bare) ?? 0) + 1);
    return [...c.entries()].filter(([, v]) => v > 1).sort((a, b) => b[1] - a[1]).slice(0, 12);
  });
  const ends = $derived.by(() => {
    const c: Record<string, number> = { 'М': 0, 'Ж': 0, 'Д': 0, 'Г': 0 };
    for (const l of content) if (l.end) c[l.end]++;
    return Object.entries(c).filter(([, v]) => v > 0);
  });
  const offMeter = $derived(poem.meter ? content.filter((l) => l.syls.length && !l.inMeter).length : 0);
</script>

<div class="sec-h"><span>Текст</span></div>
<div class="list-row"><span>Строк</span><b>{content.length}</b></div>
<div class="list-row"><span>Строф</span><b>{poem.stanzas.length}</b></div>
<div class="list-row"><span>Слов</span><b>{poem.words}</b></div>
<div class="list-row"><span>Слогов</span><b>{poem.syllables}</b></div>
<div class="list-row"><span>Слогов в строке</span><b>{sylRange}</b></div>

<div class="sec-h"><span>Ритм</span></div>
<div class="list-row"><span>Размер</span><b>{poem.meter?.full ?? 'не определён'}</b></div>
{#if poem.meter}<div class="list-row"><span>Строк со сбоем</span><b class:warn={offMeter > 0}>{offMeter}</b></div>{/if}
{#each ends as [k, v]}<div class="list-row"><span>Окончания «{k}»</span><b>{v}</b></div>{/each}
<div class="list-row"><span>Слов не в словаре</span><b>{poem.unknown.length}</b></div>

{#if vowels.length}
  <div class="sec-h"><span>Ударные гласные</span><span class="muted">звучание текста</span></div>
  {#each vowels as v}
    <div class="bar-row"><b>{v.k}</b><span class="track"><span class="fill" style:width="{v.w}%" style:background={v.color}></span></span><span class="muted n">{v.v}</span></div>
  {/each}
{/if}

<div class="sec-h"><span>Повторы слов</span></div>
{#if !repeats.length}<div class="empty">Повторов нет.</div>{/if}
{#each repeats as [w, n]}<div class="list-row"><span>{w}</span><span class="muted">×{n}</span></div>{/each}

<style>
  .warn { color: var(--acc2); }
  .bar-row { padding: 5px 16px; display: flex; align-items: center; gap: 10px; font-size: 12px; }
  .bar-row b { width: 14px; }
  .track { flex: 1; height: 6px; border-radius: 3px; background: var(--line); overflow: hidden; }
  .fill { display: block; height: 100%; border-radius: 3px; }
  .n { width: 22px; text-align: right; }
</style>
