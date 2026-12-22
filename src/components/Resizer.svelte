<script lang="ts">
  // Ручка для изменения ширины боковой панели: тянуть мышью, стрелки ←/→ с клавиатуры, двойной клик — сброс
  import { app } from '../lib/state.svelte';
  let { side }: { side: 'left' | 'right' } = $props();
  const key = side === 'left' ? 'leftWidth' : 'rightWidth';
  const DEF = side === 'left' ? 280 : 288;
  const MIN = 220, MAX = 560;
  const clamp = (v: number) => Math.round(Math.min(MAX, Math.max(MIN, v)));
  let dragging = $state(false);

  function set(v: number, persist: boolean) {
    app.settings = { ...app.settings, [key]: clamp(v) };
    if (persist) app.persist();
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, w0 = app.settings[key];
    dragging = true;
    const prev = document.body.style.cursor;
    document.body.style.cursor = 'col-resize';
    const move = (ev: PointerEvent) => set(w0 + (side === 'left' ? 1 : -1) * (ev.clientX - x0), false);
    const up = () => {
      dragging = false; document.body.style.cursor = prev; app.persist();
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  function key_(e: KeyboardEvent) {
    const d = e.shiftKey ? 40 : 10;
    if (e.key === 'ArrowLeft') { e.preventDefault(); set(app.settings[key] + (side === 'left' ? -d : d), true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); set(app.settings[key] + (side === 'left' ? d : -d), true); }
  }
</script>

<div class="rz" class:dragging role="separator" aria-orientation="vertical" aria-label={side === 'left' ? 'Ширина левой панели' : 'Ширина правой панели'}
  aria-valuemin={MIN} aria-valuemax={MAX} aria-valuenow={app.settings[key]} tabindex="0"
  title="Тяните, чтобы изменить ширину. Двойной клик — по умолчанию"
  onpointerdown={down} onkeydown={key_} ondblclick={() => set(DEF, true)}></div>

<style>
  .rz { width: 7px; margin: 0 -3px; flex-shrink: 0; cursor: col-resize; position: relative; z-index: 4; touch-action: none; }
  .rz::after { content: ''; position: absolute; top: 0; bottom: 0; left: 3px; width: 1px; background: transparent; transition: background .12s; }
  .rz:hover::after, .rz.dragging::after, .rz:focus-visible::after { background: var(--acc); width: 2px; left: 2.5px; }
  .rz:focus-visible { outline: none; }
</style>
