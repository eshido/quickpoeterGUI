<script lang="ts">
  import Icon from './Icon.svelte';
  import { app } from '../lib/state.svelte';
  import { PRESETS, type StyleKey, type Mode } from '../lib/theme';

  const styleKeys = Object.keys(PRESETS) as StyleKey[];
  const modes: { k: Mode; label: string; icon: string }[] = [
    { k: 'light', label: 'Светлая тема', icon: 'sun' },
    { k: 'dark', label: 'Тёмная тема', icon: 'moon' },
    { k: 'system', label: 'Как в системе', icon: 'monitor' }
  ];

  let editing = $state(false);
  let draft = $state('');
  let menuEl: HTMLDivElement | undefined = $state();

  function pickStyle(k: StyleKey) { app.update({ style: k, custom: {} }); app.menuOpen = false; }
  function pickSaved(i: number) { const s = app.settings.savedStyles[i]; app.update({ style: s.style, custom: { ...s.custom } }); app.menuOpen = false; }
  function startRename() { if (!app.path) return; draft = app.title; editing = true; }
  function finishRename() { editing = false; if (draft.trim() && draft !== app.title) app.rename(draft); }

  function onDocClick(e: MouseEvent) {
    if (app.menuOpen && menuEl && !menuEl.contains(e.target as Node)) app.menuOpen = false;
  }
  const status = $derived(app.readonly ? 'Классика — только чтение' : app.saving ? 'Сохранение…' : app.dirty ? 'Не сохранено' : app.path ? 'Сохранено' : 'Новый');
</script>

<svelte:document onclick={onDocClick} />

<header class="top">
  <div class="left">
    <span class="logo"><Icon name="feather" size={20} stroke={2} /></span>
    <span class="app">Quickpoeter</span>
    <span class="sep"></span>
    {#if editing}
      <!-- svelte-ignore a11y_autofocus -->
      <input class="title-input" bind:value={draft} autofocus onblur={finishRename}
        onkeydown={(e) => { if (e.key === 'Enter') finishRename(); if (e.key === 'Escape') editing = false; }} aria-label="Название файла" />
    {:else}
      <button class="title" ondblclick={startRename} title={app.path ? 'Двойной клик — переименовать' : ''}>{app.title}{app.path ? '.' + (app.path.split('.').pop()) : ''}</button>
    {/if}
    <span class="status"><span class="dot" class:warn={app.dirty}></span>{status}</span>
    {#if app.readonly}<button class="btn-ghost small" onclick={() => app.saveAsCopy()}>Сохранить копию</button>{/if}
  </div>
  <div class="right">
    <div class="menu-wrap" bind:this={menuEl}>
      <button class="palette" class:on={app.menuOpen || app.customOpen} title="Стили" aria-label="Стили" aria-expanded={app.menuOpen} aria-haspopup="menu"
        onclick={() => (app.menuOpen = !app.menuOpen)}>
        <Icon name="palette" /><Icon name="chevron" size={12} stroke={2} />
      </button>
      {#if app.menuOpen}
        <div class="menu" role="menu" aria-label="Стили">
          <div class="menu-h">Стили</div>
          {#each styleKeys as k}
            {@const c = app.dark ? PRESETS[k].dark : PRESETS[k].light}
            {@const on = app.settings.style === k && Object.keys(app.settings.custom).length === 0}
            <button class="item" role="menuitemradio" aria-checked={on} onclick={() => pickStyle(k)}>
              <span class="dots"><i style:background={c.bg}></i><i style:background={c.acc}></i><i style:background={c.acc2}></i></span>
              <span class="grow">{PRESETS[k].label}</span>
              {#if on}<span class="acc"><Icon name="check" size={14} stroke={2.4} /></span>{/if}
            </button>
          {/each}
          {#if app.settings.savedStyles.length}
            <div class="menu-h">Мои стили</div>
            {#each app.settings.savedStyles as s, i}
              <button class="item" role="menuitem" onclick={() => pickSaved(i)}>
                <span class="dots"><i style:background={s.custom.bg ?? PRESETS[s.style].dark.bg}></i><i style:background={s.custom.acc ?? PRESETS[s.style].dark.acc}></i></span>
                <span class="grow">{s.name}</span>
              </button>
            {/each}
          {/if}
          <div class="divider"></div>
          <button class="item" role="menuitem" onclick={() => { app.menuOpen = false; app.customOpen = true; }}>
            <Icon name="sliders" size={16} /><span class="grow">Расширенные настройки…</span>
          </button>
        </div>
      {/if}
    </div>
    <div class="seg" role="group" aria-label="Тема">
      {#each modes as m}
        <button class="icon" title={m.label} aria-label={m.label} aria-pressed={app.settings.mode === m.k} onclick={() => app.update({ mode: m.k })}>
          <Icon name={m.icon} size={16} />
        </button>
      {/each}
    </div>
    <button class="btn-primary" onclick={() => app.update({ panel: 'export' })}>Экспорт</button>
  </div>
</header>

<style>
  .top { height: 48px; flex-shrink: 0; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 0 12px 0 14px; background: var(--panel); border-bottom: var(--border) solid var(--line); position: relative; z-index: 10; }
  .left, .right { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .right { gap: 8px; }
  .logo { color: var(--acc); display: inline-flex; }
  .app { font-weight: 700; }
  .sep { width: 1px; height: 18px; background: var(--line); }
  .title { border: 0; background: none; padding: 4px 6px; border-radius: var(--r); font-size: 13px; max-width: 320px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .title:hover { background: var(--acc-soft); }
  .title-input { min-height: 28px; padding: 2px 8px; border-radius: var(--r); border: 1px solid var(--acc); background: var(--bg); width: 260px; font-size: 13px; outline: none; }
  .status { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); white-space: nowrap; }
  .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--acc); }
  .dot.warn { background: var(--acc2); }
  .small { min-height: 26px; font-size: 11px; }
  .menu-wrap { position: relative; }
  .palette { height: 32px; padding: 0 8px; display: inline-flex; align-items: center; gap: 4px; border-radius: var(--r); border: 1px solid transparent; background: transparent; }
  .palette:hover, .palette.on { border-color: var(--acc); background: var(--acc-soft); }
  .menu { position: absolute; top: 40px; right: 0; width: 264px; padding: 4px; background: var(--panel); border: 1px solid var(--line); border-radius: calc(var(--r) + 2px); box-shadow: 0 12px 32px var(--shadow); display: flex; flex-direction: column; z-index: 30; }
  .menu-h { padding: 10px 12px 6px; font-size: 11px; font-weight: 600; color: var(--muted); }
  .item { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 36px; padding: 6px 10px; border: 0; border-radius: var(--r); background: transparent; font-size: 13px; text-align: left; }
  .item:hover { background: var(--acc-soft); }
  .grow { flex: 1; }
  .acc { color: var(--acc); display: inline-flex; }
  .dots { display: flex; gap: 3px; }
  .dots i { width: 12px; height: 12px; border-radius: 50%; border: 1px solid var(--line); display: inline-block; }
  .divider { height: 1px; margin: 6px 0; background: var(--line); }
</style>
