<script lang="ts">
  import { onMount } from 'svelte';
  import { app, type Panel } from './lib/state.svelte';
  import TopBar from './components/TopBar.svelte';
  import Rail from './components/Rail.svelte';
  import Editor from './components/Editor.svelte';
  import PropsPanel from './components/PropsPanel.svelte';
  import CustomPanel from './components/CustomPanel.svelte';
  import Library from './components/panels/Library.svelte';
  import Theory from './components/panels/Theory.svelte';
  import Rhymes from './components/panels/Rhymes.svelte';
  import Analysis from './components/panels/Analysis.svelte';
  import History from './components/panels/History.svelte';
  import Export from './components/panels/Export.svelte';
  import Help from './components/panels/Help.svelte';
  import SettingsPanel from './components/panels/Settings.svelte';
  import { wordAt } from './lib/analysis';
  import Resizer from './components/Resizer.svelte';
  import RhythmLab from './components/rhythm/RhythmLab.svelte';
  import BeatLab from './components/beat/BeatLab.svelte';
  import TheoryBook from './components/book/TheoryBook.svelte';
  import Trainer from './components/trainer/Trainer.svelte';

  const TITLES: Record<Panel, string> = {
    editor: '', library: 'Библиотека', theory: 'Теория стихосложения', rhymes: 'Рифмы и словарь', analysis: 'Анализ',
    history: 'История версий', export: 'Экспорт', help: 'Горячие клавиши', settings: 'Настройки'
  };

  let editor: Editor | undefined = $state();

  onMount(() => {
    app.init();
    // Не passive: иначе preventDefault не отменит прокрутку при Ctrl + колесо
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  });
  $effect(() => { app.applyTheme(); });

  function openPanel(p: Panel) { app.view = 'editor'; app.update({ panel: p }); }

  function onWheel(e: WheelEvent) {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    app.textSizeBy(e.deltaY < 0 ? 2 : -2);
  }

  function onKey(e: KeyboardEvent) {
    const ctrl = e.ctrlKey || e.metaKey;
    const code = e.code;
    if (e.key === 'F1') { e.preventDefault(); app.view = app.view === 'book' ? 'editor' : 'book'; return; }
    if (e.key === 'Escape') { app.menuOpen = false; return; }
    if (!ctrl) return;
    // Размер текста стиха: Ctrl + «=»/«+» (и на цифровом блоке), Ctrl + «−», Ctrl + 0. Масштаб интерфейса — в настройках.
    if (code === 'Equal' || code === 'NumpadAdd' || e.key === '+') { e.preventDefault(); app.textSizeBy(2); return; }
    if (code === 'Minus' || code === 'NumpadSubtract') { e.preventDefault(); app.textSizeBy(-2); return; }
    if ((code === 'Digit0' || code === 'Numpad0') && !e.shiftKey) { e.preventDefault(); app.textSizeBy(0); return; }
    if (code === 'KeyS' && !e.shiftKey) { e.preventDefault(); app.save(true); }
    else if (code === 'KeyN' && !e.shiftKey) { e.preventDefault(); app.newPoem(); }
    else if (code === 'KeyE' && !e.shiftKey) { e.preventDefault(); openPanel('export'); }
    else if (code === 'KeyR' && !e.shiftKey) {
      e.preventDefault();
      const w = wordAt(app.text, app.caret);
      if (w) app.rhymeQuery = w.text.replace(/\u0301/g, '').toLowerCase();
      openPanel('rhymes');
    }
    else if (code === 'Quote' || e.key === "'") { e.preventDefault(); editor?.stressAtCaret(); }
    else if (e.shiftKey && code === 'KeyD') { e.preventDefault(); app.update({ mode: app.dark ? 'light' : 'dark' }); }
    else if (e.shiftKey && code === 'KeyP') { e.preventDefault(); app.menuOpen = !app.menuOpen; }
    else if (!e.shiftKey && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
      e.preventDefault();
      app.update({ highlight: code === 'Digit1' ? 'stress' : code === 'Digit2' ? 'asson' : 'none' });
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="root" style:--left-w="{app.settings.leftWidth}px" style:--right-w="{app.settings.rightWidth}px">
  <TopBar />
  <div class="body">
    <Rail />
    {#if app.view === 'book'}<TheoryBook />
    {:else if app.view === 'trainer'}<Trainer />
    {:else if app.view === 'rhythm'}<RhythmLab />
    {:else if app.view === 'beat'}<BeatLab />
    {:else}
    {#if app.settings.panel !== 'editor'}
      <aside class="left scroll" aria-label={TITLES[app.settings.panel]}>
        <div class="panel-head">{TITLES[app.settings.panel]}</div>
        {#if app.settings.panel === 'library'}<Library />
        {:else if app.settings.panel === 'theory'}<Theory />
        {:else if app.settings.panel === 'rhymes'}<Rhymes insert={(w) => editor?.insertWord(w)} />
        {:else if app.settings.panel === 'analysis'}<Analysis />
        {:else if app.settings.panel === 'history'}<History />
        {:else if app.settings.panel === 'export'}<Export />
        {:else if app.settings.panel === 'help'}<Help />
        {:else if app.settings.panel === 'settings'}<SettingsPanel />{/if}
      </aside>
      <Resizer side="left" />
    {/if}
    <main class="center"><Editor bind:this={editor} /></main>
    <Resizer side="right" />
    {#if app.customOpen}<CustomPanel />{:else}<PropsPanel setStress={(i) => editor?.stressVowel(i)} />{/if}
    {/if}
  </div>
  {#if app.toast}<div class="toast" role="status">{app.toast}</div>{/if}
</div>

<style>
  .root { height: 100%; display: flex; flex-direction: column; background: var(--bg); }
  .body { flex: 1; display: flex; min-height: 0; }
  .left { width: var(--left-w); flex-shrink: 0; background: var(--panel); border-right: var(--border) solid var(--line); padding-bottom: 16px; overflow-x: hidden; }
  .center { flex: 1; min-width: 0; display: flex; }
  .toast { position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); padding: 8px 14px; border-radius: var(--r); background: var(--text); color: var(--bg); font-size: 12px; font-weight: 600; box-shadow: 0 8px 24px var(--shadow); z-index: 50; }
</style>
