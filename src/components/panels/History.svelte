<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import * as api from '../../lib/api';

  let snaps = $state<api.Snapshot[]>([]);
  $effect(() => {
    void app.savedText;
    const p = app.path;
    if (!p) { snaps = []; return; }
    api.listSnapshots(p).then((s) => (snaps = s));
  });
  const fmt = (ms: number) => {
    const d = new Date(ms);
    const today = new Date();
    const sameDay = d.toDateString() === today.toDateString();
    return (sameDay ? 'Сегодня, ' : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ', ') + d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  };
  async function restore(s: api.Snapshot) {
    const text = await api.readText(s.path);
    if (app.dirty) await app.save(false);
    app.setText(text);
    app.notify('Версия восстановлена — сохраните, чтобы закрепить (Ctrl+S)');
  }
</script>

{#if !app.path}
  <div class="empty">История появится, когда стих будет сохранён в библиотеку.{#if app.readonly} Классику можно сохранить копией.{/if}</div>
{:else if !snaps.length}
  <div class="empty">Снимков пока нет. Они создаются при каждом сохранении (Ctrl+S и автосохранение).</div>
{:else}
  <div class="pad muted small">Снимок делается при каждом сохранении, если текст изменился. Хранятся последние 200.</div>
  {#each snaps as s, i}
    <div class="snap" class:cur={i === 0}>
      <span class="dot"></span>
      <div class="col"><b>{fmt(s.time)}</b><span class="muted">{s.lines} стр. · {s.preview}</span></div>
      {#if i > 0}<button class="btn-ghost" onclick={() => restore(s)}>Открыть</button>{/if}
    </div>
  {/each}
{/if}

<style>
  .small { font-size: 12px; }
  .snap { display: flex; align-items: center; gap: 10px; padding: 8px 16px; font-size: 12px; }
  .snap.cur { background: var(--acc-soft); }
  .dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: var(--line); }
  .cur .dot { background: var(--acc); }
  .col { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .col span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
