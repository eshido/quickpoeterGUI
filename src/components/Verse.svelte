<script lang="ts">
  // Строка с подсветкой ударных гласных и (по желанию) схемой ритма под каждым слогом
  import type { Line, Cell } from '../lib/analysis';
  let { line, cells = [], showScheme = false, active = -1, big = false }: { line: Line; cells?: Cell[]; showScheme?: boolean; active?: number; big?: boolean } = $props();

  interface Piece { t: string; syl: number }
  const pieces = $derived.by(() => {
    const at = new Map<number, number>();
    line.syls.forEach((s, i) => at.set(s.pos, i));
    const out: Piece[] = [];
    let buf = '';
    for (let i = 0; i < line.text.length; i++) {
      const si = at.get(i);
      if (si !== undefined) {
        if (buf) { out.push({ t: buf, syl: -1 }); buf = ''; }
        let t = line.text[i];
        if (line.text[i + 1] === '\u0301') i++;
        out.push({ t, syl: si });
      } else buf += line.text[i];
    }
    if (buf) out.push({ t: buf, syl: -1 });
    return out;
  });
  const kind = (i: number) => line.syls[i]?.kind;
</script>

<span class="verse" class:big>
  {#each pieces as p}
    {#if p.syl < 0}<span>{p.t}</span>{:else}
      <span class="v" class:st={kind(p.syl) === 'P'} class:mono={kind(p.syl) === 'mono'} class:viol={cells[p.syl] === 'viol'} class:active={p.syl === active}>
        {p.t}{#if showScheme && cells[p.syl]}<i class="mark {cells[p.syl]}"></i>{/if}
      </span>
    {/if}
  {/each}
</span>

<style>
  .verse { font-family: var(--font); font-size: 18px; line-height: 2.1; white-space: pre-wrap; }
  .verse.big { font-size: 24px; }
  .v { position: relative; border-radius: 3px; transition: background .12s; }
  .st { color: var(--acc); background: var(--acc-soft); }
  .mono { color: color-mix(in srgb, var(--acc) 70%, var(--text)); }
  .viol { color: var(--acc2); background: var(--acc2-soft); }
  .active { outline: 2px solid var(--acc); outline-offset: 1px; }
  .mark { position: absolute; left: 50%; bottom: -0.35em; transform: translateX(-50%); width: 7px; height: 7px; border-radius: var(--dot-r); border: 1.5px solid var(--line); }
  .mark.stress { background: var(--acc); border-color: var(--acc); }
  .mark.mono { background: color-mix(in srgb, var(--acc) 45%, transparent); border-color: var(--acc); }
  .mark.strong { border-color: var(--acc); opacity: .6; }
  .mark.viol { background: var(--acc2); border-color: var(--acc2); }
</style>
