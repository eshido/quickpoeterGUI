<script lang="ts">
  import Icon from '../Icon.svelte';
  import { app } from '../../lib/state.svelte';
  import * as api from '../../lib/api';

  let poems = $state<api.PoemMeta[]>([]);
  let classics = $state<api.Classic[]>([]);
  let q = $state('');
  let error = $state('');

  $effect(() => {
    void app.libraryVersion; const dir = app.settings.libraryDir;
    if (!dir) return;
    api.listPoems(dir).then((p) => { poems = p; error = ''; }).catch((e) => (error = String(e)));
  });
  $effect(() => { api.listClassics().then((c) => (classics = c)); });

  const low = $derived(q.trim().toLowerCase());
  const myList = $derived(poems.filter((p) => !low || p.title.toLowerCase().includes(low)));
  const classicList = $derived(classics.filter((c) => !low || (c.title + ' ' + c.author + ' ' + c.text).toLowerCase().includes(low)));
  const fmtDate = (s: number) => s ? new Date(s * 1000).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '';
</script>

<div class="pad"><input class="input" placeholder="Поиск по названию и тексту классики" bind:value={q} aria-label="Поиск по библиотеке" /></div>

<div class="sec-h"><span>Мои стихи</span><span class="muted">{poems.length}</span></div>
{#if error}<div class="empty">Не удалось открыть папку: {error}</div>{/if}
{#if !myList.length && !error}<div class="empty">{low ? 'Ничего не найдено.' : 'Пока пусто. Создайте первый стих — он сохранится в папку библиотеки.'}</div>{/if}
{#each myList as p}
  <button class="file" class:cur={app.path === p.path} onclick={() => app.open(p.path)} title={p.path}>
    <Icon name="file" size={14} />
    <span class="name">{p.title}</span>
    <span class="date">{fmtDate(p.modified)}</span>
    <span class="ext" class:md={p.ext === 'md'}>{p.ext}</span>
  </button>
{/each}
<div class="actions">
  <button class="btn-primary grow" onclick={() => app.newPoem('md')}><Icon name="plus" size={14} stroke={2.2} /> Новый стих (.md)</button>
  <button class="btn-ghost" title="Новый стих в формате .txt" onclick={() => app.newPoem('txt')}>.txt</button>
</div>

<div class="sec-h"><span>Классика</span><span class="muted">открывается только для чтения</span></div>
{#each classicList as c}
  <button class="file" class:cur={app.readonly && app.title === c.title} onclick={() => app.openText(c.text, c.title, true)}>
    <Icon name="file" size={14} />
    <span class="name">{c.title}</span>
    <span class="date">{c.author.split(',')[0].split(' ').pop()}</span>
  </button>
{/each}

<style>
  .file { display: flex; align-items: center; gap: 8px; width: calc(100% - 16px); margin: 0 8px; padding: 7px 8px; border: 0; border-radius: var(--r); background: transparent; font-size: 12px; text-align: left; color: var(--text); }
  .file:hover { background: color-mix(in srgb, var(--acc) 10%, transparent); }
  .file.cur { background: var(--acc-soft); }
  .name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .date { font-size: 11px; color: var(--muted); white-space: nowrap; }
  .ext { font-family: var(--mono); font-size: 10px; padding: 1px 5px; border-radius: 3px; border: 1px solid var(--line); color: var(--muted); }
  .ext.md { color: var(--acc); }
  .actions { display: flex; gap: 8px; padding: 12px; }
  .grow { flex: 1; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
</style>
