<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import * as api from '../../lib/api';

  async function pick() {
    const p = await api.pickFolder(app.settings.libraryDir);
    if (p) { app.update({ libraryDir: p }); app.libraryVersion++; }
  }
  async function resetDir() {
    app.update({ libraryDir: await api.defaultLibraryDir() }); app.libraryVersion++;
  }
</script>

<div class="sec-h"><span>Библиотека</span></div>
<div class="pad stack">
  <span class="muted small">Папка</span>
  <div class="row">
    <input class="input" value={app.settings.libraryDir} readonly aria-label="Папка библиотеки" title={app.settings.libraryDir} />
    <button class="btn-ghost" onclick={pick}>Обзор</button>
  </div>
  <button class="link" onclick={resetDir}>Вернуть «Документы\Quickpoeter»</button>
  <span class="muted small">Формат новых стихов</span>
  <div class="seg" role="group" aria-label="Формат по умолчанию">
    <button aria-pressed={app.settings.defaultExt === 'md'} onclick={() => app.update({ defaultExt: 'md' })}>.md</button>
    <button aria-pressed={app.settings.defaultExt === 'txt'} onclick={() => app.update({ defaultExt: 'txt' })}>.txt</button>
  </div>
</div>

<div class="sec-h"><span>Интерфейс</span></div>
<div class="pad stack">
  <span class="muted small">Масштаб панелей, меню и текста целиком. Размер только текста стиха — Ctrl + / Ctrl −.</span>
  <div class="seg" role="group" aria-label="Масштаб интерфейса">
    {#each [0.8, 0.9, 1, 1.1, 1.25, 1.5] as z}
      <button aria-pressed={app.settings.zoom === z} onclick={() => app.setUiZoom(z)}>{Math.round(z * 100)}%</button>
    {/each}
  </div>
</div>

<div class="sec-h"><span>Сохранение</span></div>
<label class="check"><input type="checkbox" checked={app.settings.autosave} onchange={(e) => app.update({ autosave: (e.target as HTMLInputElement).checked })} />Автосохранение каждые 30 с</label>
<label class="check"><input type="checkbox" checked={app.settings.snapshotOnSave} onchange={(e) => app.update({ snapshotOnSave: (e.target as HTMLInputElement).checked })} />Снимок в историю при сохранении</label>

<div class="sec-h"><span>Анализ</span></div>
<label class="check"><input type="checkbox" checked={app.settings.markDeviations} onchange={(e) => app.update({ markDeviations: (e.target as HTMLInputElement).checked })} />Отмечать сбои ритма в тексте</label>
<label class="check"><input type="checkbox" checked={app.settings.showPyrrhic} onchange={(e) => app.update({ showPyrrhic: (e.target as HTMLInputElement).checked })} />Показывать пиррихии в схеме ритма</label>

<div class="sec-h"><span>Словарь</span></div>
<div class="list-row"><span>Ударения</span><span class="muted">Зализняк, встроенный</span></div>
<div class="list-row"><span>Статус</span><span class="muted">{app.dictReady ? 'загружен' : 'загружается…'}</span></div>

<style>
  .small { font-size: 12px; }
  .row { display: flex; gap: 6px; }
</style>
