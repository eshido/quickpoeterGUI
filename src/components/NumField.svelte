<script lang="ts">
  // Числовое поле как в Figma: тянуть иконку влево-вправо, вводить число или стрелками ↑/↓
  import Icon from './Icon.svelte';
  let { label, icon, value, min, max, step, unit, decimals = 0, onchange }: {
    label: string; icon: string; value: number; min: number; max: number; step: number; unit: string; decimals?: number;
    onchange: (v: number) => void;
  } = $props();

  const id = 'nf-' + Math.random().toString(36).slice(2, 8);
  const clamp = (v: number) => +Math.min(max, Math.max(min, Math.round(v / step) * step)).toFixed(decimals);
  const shown = $derived((+value).toFixed(decimals));

  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, v0 = +value;
    const prev = document.body.style.cursor;
    document.body.style.cursor = 'ew-resize';
    const move = (ev: PointerEvent) => onchange(clamp(v0 + Math.round((ev.clientX - x0) / 2) * step));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); document.body.style.cursor = prev; };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function commit(e: Event) {
    const v = parseFloat((e.target as HTMLInputElement).value.replace(',', '.'));
    if (!isNaN(v)) onchange(clamp(v));
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const mul = e.shiftKey ? 10 : 1;
      onchange(clamp(+value + (e.key === 'ArrowUp' ? step : -step) * mul));
    }
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
  }
</script>

<div class="nf-wrap">
  <span class="cap">{label}</span>
  <div class="nf" title="{label} — тяните иконку влево-вправо">
    <label for={id} class="handle" onpointerdown={down}><Icon name={icon} size={14} /></label>
    <input {id} type="text" inputmode="decimal" aria-label={label} value={shown} onchange={commit} onkeydown={key} />
    <span class="unit">{unit}</span>
  </div>
</div>

<style>
  .nf-wrap { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  .cap { font-size: 11px; color: var(--muted); }
  .nf { display: flex; align-items: center; gap: 2px; height: 30px; padding-right: 8px; border-radius: var(--r); background: var(--bg); box-shadow: inset 0 0 0 1px var(--line); }
  .nf:focus-within { box-shadow: inset 0 0 0 1px var(--acc); }
  .handle { width: 28px; height: 28px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; color: var(--muted); cursor: ew-resize; user-select: none; touch-action: none; }
  .handle:hover { color: var(--text); }
  input { flex: 1; min-width: 0; width: 100%; height: 26px; padding: 0 2px; border: 0; background: transparent; color: var(--text); font-size: 12px; outline: none; font-variant-numeric: tabular-nums; }
  .unit { font-size: 11px; color: var(--muted); }
</style>
