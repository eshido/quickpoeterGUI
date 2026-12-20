<script lang="ts">
  // Схема ритма: по квадрату на слог
  import type { Cell } from '../lib/analysis';
  let { cells, size = 10, active = -1 }: { cells: Cell[]; size?: number; active?: number } = $props();
</script>

<span class="cells" style:--s="{size}px" aria-hidden="true">
  {#each cells as c, i}<i class="cell {c}" class:active={i === active}></i>{/each}
</span>

<style>
  .cells { display: inline-flex; gap: calc(var(--s) * 0.35); align-items: center; flex-wrap: wrap; }
  .cell { width: var(--s); height: var(--s); border-radius: var(--dot-r); border: 2px solid var(--line); transition: transform .12s; }
  .cell.stress { background: var(--acc); border-color: var(--acc); }
  .cell.mono { background: color-mix(in srgb, var(--acc) 45%, transparent); border-color: var(--acc); }
  .cell.strong { border-color: var(--acc); opacity: .55; }
  .cell.viol { background: var(--acc2); border-color: var(--acc2); }
  .cell.unknown { border-style: dotted; border-color: var(--muted); }
  .cell.active { transform: scale(1.5); }
</style>
