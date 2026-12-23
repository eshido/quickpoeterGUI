<script lang="ts">
  import Icon from './Icon.svelte';
  import { app, type Panel } from '../lib/state.svelte';

  const items: { k: Panel; label: string }[] = [
    { k: 'editor', label: 'Редактор (скрыть панель)' },
    { k: 'library', label: 'Библиотека' },
    { k: 'theory', label: 'Теория (кратко)' },
    { k: 'rhymes', label: 'Рифмы и словарь (Ctrl+R)' },
    { k: 'analysis', label: 'Анализ' },
    { k: 'history', label: 'История версий' },
    { k: 'export', label: 'Экспорт (Ctrl+E)' },
    { k: 'help', label: 'Горячие клавиши и справка' }
  ];
</script>

<nav class="rail" aria-label="Разделы">
  {#each items as it}
    <button title={it.label} aria-label={it.label} aria-pressed={app.view === 'editor' && app.settings.panel === it.k} onclick={() => { app.view = 'editor'; app.update({ panel: it.k }); }}>
      <Icon name={it.k} size={20} stroke={1.7} />
    </button>
  {/each}
  <div class="sep"></div>
  <button title="Учебник (F1)" aria-label="Учебник" aria-pressed={app.view === 'book'} onclick={() => (app.view = app.view === 'book' ? 'editor' : 'book')}>
    <Icon name="theory" size={20} stroke={1.7} /><span class="plus">+</span>
  </button>
  <button title="Лаборатория ритма" aria-label="Лаборатория ритма" aria-pressed={app.view === 'rhythm'} onclick={() => (app.view = app.view === 'rhythm' ? 'editor' : 'rhythm')}>
    <Icon name="rhythm" size={20} stroke={1.7} />
  </button>
  <button title="Бит: текст под музыку" aria-label="Бит" aria-pressed={app.view === 'beat'} onclick={() => (app.view = app.view === 'beat' ? 'editor' : 'beat')}>
    <Icon name="beat" size={20} stroke={1.7} />
  </button>
  <button title="Тренажёр" aria-label="Тренажёр" aria-pressed={app.view === 'trainer'} onclick={() => (app.view = app.view === 'trainer' ? 'editor' : 'trainer')}>
    <Icon name="target" size={20} stroke={1.7} />
  </button>
  <div class="grow"></div>
  <button title="Настройки" aria-label="Настройки" aria-pressed={app.view === 'editor' && app.settings.panel === 'settings'} onclick={() => { app.view = 'editor'; app.update({ panel: 'settings' }); }}>
    <Icon name="settings" size={20} stroke={1.7} />
  </button>
</nav>

<style>
  .rail { width: 52px; flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 0; background: var(--panel); border-right: var(--border) solid var(--line); }
  button { width: 40px; height: 40px; border: 0; border-radius: var(--r); display: inline-flex; align-items: center; justify-content: center; background: transparent; color: var(--muted); }
  button:hover { color: var(--text); }
  button[aria-pressed='true'] { background: var(--acc-soft); color: var(--acc); }
  .grow { flex: 1; }
  .sep { width: 24px; height: 1px; background: var(--line); margin: 4px 0; }
  button { position: relative; }
  .plus { position: absolute; right: 5px; bottom: 3px; font-size: 11px; font-weight: 800; line-height: 1; }
</style>
