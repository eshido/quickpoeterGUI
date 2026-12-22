<script lang="ts">
  import Icon from './Icon.svelte';
  import NumField from './NumField.svelte';
  import { app } from '../lib/state.svelte';
  import { FONT_STACKS, PRESETS, type Colors, type Density, type MarkKind, type Tokens } from '../lib/theme';
  import * as api from '../lib/api';

  const t = $derived(app.tokens);
  const colorRows: { k: keyof Colors; label: string }[] = [
    { k: 'bg', label: 'Фон' }, { k: 'panel', label: 'Панели' }, { k: 'line', label: 'Линии' },
    { k: 'text', label: 'Текст' }, { k: 'muted', label: 'Вторичный текст' },
    { k: 'acc', label: 'Акцент и ударение' }, { k: 'acc2', label: 'Второй акцент, сбои' }
  ];
  const fonts = Object.keys(FONT_STACKS);
  const dens: { k: Density; label: string }[] = [{ k: 'compact', label: 'Плотно' }, { k: 'normal', label: 'Обычно' }, { k: 'loose', label: 'Свободно' }];
  const marks: { k: MarkKind; label: string }[] = [{ k: 'acute', label: 'Акут + фон' }, { k: 'bar', label: 'Черта сверху' }, { k: 'fill', label: 'Только фон' }, { k: 'under', label: 'Подчёркивание' }];

  let naming = $state(false);
  let styleName = $state('');
  let fileInput: HTMLInputElement | undefined = $state();

  const set = (k: keyof Tokens, v: unknown) => app.setCustom(k, v);
  function hexInput(k: keyof Colors, e: Event) {
    let v = (e.target as HTMLInputElement).value.trim();
    if (!v.startsWith('#')) v = '#' + v;
    if (/^#[0-9a-fA-F]{6}$/.test(v)) set(k, v.toUpperCase());
  }
  function saveStyle() {
    const name = styleName.trim();
    if (!name) return;
    const list = app.settings.savedStyles.filter((s) => s.name !== name);
    list.push({ name, style: app.settings.style, custom: { ...app.settings.custom } });
    app.update({ savedStyles: list });
    naming = false; styleName = '';
    app.notify('Стиль «' + name + '» сохранён — он появится в меню стилей');
  }
  async function exportStyle() {
    const data = JSON.stringify({ quickpoeterStyle: 1, base: app.settings.style, custom: app.settings.custom }, null, 2);
    const p = await api.pickSavePath('Мой стиль.json', 'json', 'Стиль Quickpoeter');
    if (p) { await api.writeText(p, data); app.notify('Стиль экспортирован'); }
    else if (!api.inTauri) { await navigator.clipboard?.writeText(data); app.notify('Стиль скопирован в буфер'); }
  }
  async function importStyle(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j.custom || !(j.base in PRESETS)) throw new Error('не тот формат');
      app.update({ style: j.base, custom: j.custom });
      app.notify('Стиль загружен');
    } catch (err) { app.notify('Не удалось прочитать файл стиля: ' + err); }
    (e.target as HTMLInputElement).value = '';
  }
</script>

<aside class="custom scroll" aria-label="Настройка стиля">
  <div class="panel-head">
    <span>Настройка стиля</span>
    <button class="icon-btn" title="Закрыть" aria-label="Закрыть настройку стиля" onclick={() => (app.customOpen = false)}><Icon name="close" size={14} stroke={2} /></button>
  </div>
  <div class="pad muted small">Основа: {PRESETS[app.settings.style].label}, {app.dark ? 'тёмная' : 'светлая'}. Изменения видны сразу и сохраняются.</div>

  <div class="sec-h"><span>Цвета</span></div>
  {#each colorRows as c}
    <div class="color-row">
      <input type="color" value={t[c.k]} oninput={(e) => set(c.k, (e.target as HTMLInputElement).value.toUpperCase())} aria-label={c.label} />
      <span class="grow">{c.label}</span>
      <input class="hex" value={t[c.k].toUpperCase()} onchange={(e) => hexInput(c.k, e)} aria-label="{c.label}, HEX" maxlength="7" />
    </div>
  {/each}

  <div class="sec-h"><span>Типографика</span></div>
  <label class="field-row">Шрифт стиха
    <select class="select" value={t.fontName} onchange={(e) => set('fontName', (e.target as HTMLSelectElement).value)}>
      {#each fonts as f}<option value={f}>{f}</option>{/each}
    </select>
  </label>
  <label class="field-row">Шрифт интерфейса
    <select class="select" value={t.uiName} onchange={(e) => set('uiName', (e.target as HTMLSelectElement).value)}>
      {#each fonts as f}<option value={f}>{f}</option>{/each}
    </select>
  </label>
  <div class="nums">
    <NumField label="Размер" icon="nSize" value={t.size} min={12} max={48} step={1} unit="px" onchange={(v) => set('size', v)} />
    <NumField label="Интерлиньяж" icon="nLh" value={t.lh} min={1} max={2.6} step={0.05} decimals={2} unit="×" onchange={(v) => set('lh', v)} />
    <NumField label="Трекинг" icon="nLs" value={t.ls} min={-0.05} max={0.2} step={0.01} decimals={2} unit="em" onchange={(v) => set('ls', v)} />
  </div>

  <div class="sec-h"><span>Форма</span></div>
  <div class="nums">
    <NumField label="Скругление" icon="nR" value={t.r} min={0} max={24} step={1} unit="px" onchange={(v) => set('r', v)} />
    <NumField label="Рамки" icon="nBorder" value={t.border} min={0} max={3} step={1} unit="px" onchange={(v) => set('border', v)} />
  </div>
  <div class="pad stack">
    <span class="small">Плотность строк</span>
    <div class="seg" role="group" aria-label="Плотность строк">
      {#each dens as d}<button aria-pressed={t.density === d.k} onclick={() => set('density', d.k)}>{d.label}</button>{/each}
    </div>
  </div>

  <div class="sec-h"><span>Отметка ударения</span></div>
  <div class="pad grid2">
    {#each marks as m}<button class="tile" aria-pressed={t.mark === m.k} onclick={() => set('mark', m.k)}>{m.label}</button>{/each}
  </div>

  <div class="sec-h"><span>Стиль</span></div>
  <div class="pad stack">
    {#if naming}
      <div class="name-row">
        <!-- svelte-ignore a11y_autofocus -->
        <input class="input" placeholder="Название стиля" bind:value={styleName} autofocus onkeydown={(e) => e.key === 'Enter' && saveStyle()} aria-label="Название стиля" />
        <button class="btn-primary" onclick={saveStyle}>OK</button>
      </div>
    {:else}
      <button class="btn-primary wide" onclick={() => (naming = true)}>Сохранить как свой стиль</button>
    {/if}
    <div class="three">
      <button class="btn-ghost" onclick={() => app.update({ custom: {} })}>Сбросить</button>
      <button class="btn-ghost" onclick={exportStyle}>Экспорт</button>
      <button class="btn-ghost" onclick={() => fileInput?.click()}>Импорт</button>
    </div>
    <input type="file" accept=".json,application/json" hidden bind:this={fileInput} onchange={importStyle} />
  </div>
</aside>

<style>
  .custom { width: var(--right-w); flex-shrink: 0; overflow-x: hidden; background: var(--panel); border-left: var(--border) solid var(--line); padding-bottom: 20px; }
  .small { font-size: 12px; }
  .grow { flex: 1; }
  .color-row { display: flex; align-items: center; gap: 10px; padding: 3px 16px; font-size: 12px; min-height: 30px; }
  .color-row input[type='color'] { width: 22px; height: 22px; padding: 0; border: 1px solid var(--line); border-radius: 4px; background: none; cursor: pointer; }
  .color-row input[type='color']::-webkit-color-swatch-wrapper { padding: 0; }
  .color-row input[type='color']::-webkit-color-swatch { border: 0; border-radius: 3px; }
  .hex { width: 76px; height: 26px; padding: 0 6px; border: 0; border-radius: var(--r); background: var(--bg); box-shadow: inset 0 0 0 1px var(--line); font-family: var(--mono); font-size: 11px; color: var(--muted); outline: none; }
  .hex:focus { box-shadow: inset 0 0 0 1px var(--acc); color: var(--text); }
  .nums { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 8px; padding: 4px 16px 12px; }
  .three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .name-row { display: flex; gap: 6px; }
</style>
