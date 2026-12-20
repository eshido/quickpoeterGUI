<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import Icon from '../Icon.svelte';
  import Feet from './Feet.svelte';
  import TryLine from './TryLine.svelte';
  import Ends from './Ends.svelte';
  import Rhyme from './Rhyme.svelte';
  import Variations from './Variations.svelte';

  const SECTIONS = [
    { k: 'feet', t: 'Стопа и размер', d: 'схемы, метроном, примеры' },
    { k: 'try', t: 'Примерка строки', d: 'своя строка × 5 размеров' },
    { k: 'variations', t: 'Пиррихий и спондей', d: 'живые отклонения' },
    { k: 'ends', t: 'Окончания', d: 'М, Ж, Д, Г' },
    { k: 'rhyme', t: 'Рифмовка', d: 'схемы и связи строк' }
  ];
  let scroller: HTMLDivElement | undefined = $state();
  $effect(() => { void app.bookSection; scroller?.scrollTo({ top: 0 }); });
</script>

<div class="book">
  <nav class="toc" aria-label="Разделы учебника">
    <button class="back" onclick={() => (app.view = 'editor')}>← К редактору</button>
    <div class="h">Учебник</div>
    {#each SECTIONS as s, i}
      <button class="item" aria-current={app.bookSection === s.k} onclick={() => (app.bookSection = s.k)}>
        <span class="n">{i + 1}</span><span class="col"><b>{s.t}</b><span class="muted">{s.d}</span></span>
      </button>
    {/each}
    <div class="grow"></div>
    <button class="item" onclick={() => (app.view = 'trainer')}><span class="n"><Icon name="target" size={14} /></span><span class="col"><b>Тренажёр</b><span class="muted">закрепить на практике</span></span></button>
  </nav>
  <div class="content scroll" bind:this={scroller}>
    <div class="inner">
      {#if app.bookSection === 'feet'}<Feet />
      {:else if app.bookSection === 'try'}<TryLine />
      {:else if app.bookSection === 'variations'}<Variations />
      {:else if app.bookSection === 'ends'}<Ends />
      {:else if app.bookSection === 'rhyme'}<Rhyme />{/if}
    </div>
  </div>
</div>

<style>
  .book { flex: 1; display: flex; min-width: 0; background: var(--bg); }
  .toc { width: 240px; flex-shrink: 0; display: flex; flex-direction: column; gap: 4px; padding: 14px 10px; border-right: var(--border) solid var(--line); background: var(--panel); }
  .back { align-self: flex-start; border: 0; background: none; color: var(--acc); font-weight: 600; padding: 4px 6px; margin-bottom: 8px; }
  .h { font-size: 11px; font-weight: 600; color: var(--muted); padding: 4px 8px; }
  .item { display: flex; gap: 10px; align-items: flex-start; width: 100%; padding: 8px; border: 0; border-radius: var(--r); background: transparent; text-align: left; color: var(--text); }
  .item:hover { background: color-mix(in srgb, var(--acc) 10%, transparent); }
  .item[aria-current='true'] { background: var(--acc-soft); }
  .n { width: 22px; height: 22px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; border-radius: 50%; border: 1px solid var(--line); font-size: 11px; font-weight: 700; }
  .item[aria-current='true'] .n { background: var(--acc); color: var(--on-acc); border-color: var(--acc); }
  .col { display: flex; flex-direction: column; gap: 2px; font-size: 12px; }
  .col b { font-size: 13px; }
  .grow { flex: 1; }
  .content { flex: 1; min-width: 0; overflow-y: auto; }
  .inner { max-width: 880px; margin: 0 auto; padding: 28px 32px 60px; }
</style>
