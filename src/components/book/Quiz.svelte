<script lang="ts">
  import type { Quiz } from '../../lib/book';
  let { items }: { items: Quiz[] } = $props();
  let picked = $state<Record<number, number>>({});
  const score = $derived(Object.entries(picked).filter(([i, a]) => items[+i].answer === a).length);
</script>

<section class="quiz" aria-label="Проверь себя">
  <div class="qh"><b>Проверь себя</b>{#if Object.keys(picked).length === items.length}<span class="muted">{score} из {items.length}</span>{/if}</div>
  {#each items as it, i}
    <div class="q">
      <div class="qq">{it.q}</div>
      <div class="opts">
        {#each it.options as o, k}
          <button class="opt" disabled={picked[i] !== undefined}
            class:right={picked[i] !== undefined && k === it.answer}
            class:wrong={picked[i] === k && k !== it.answer}
            onclick={() => (picked = { ...picked, [i]: k })}>{o}</button>
        {/each}
      </div>
      {#if picked[i] !== undefined}<div class="why" class:ok={picked[i] === it.answer}>{picked[i] === it.answer ? 'Верно. ' : 'Не совсем. '}{it.why}</div>{/if}
    </div>
  {/each}
  {#if Object.keys(picked).length}<button class="link" onclick={() => (picked = {})}>Пройти заново</button>{/if}
</section>

<style>
  .quiz { margin-top: 28px; padding: 18px 20px; border-radius: calc(var(--r) + 4px); border: 1px solid var(--line); background: var(--panel); display: flex; flex-direction: column; gap: 16px; }
  .qh { display: flex; justify-content: space-between; font-size: 14px; }
  .q { display: flex; flex-direction: column; gap: 8px; }
  .qq { font-size: 14px; font-weight: 600; }
  .opts { display: flex; flex-wrap: wrap; gap: 6px; }
  .opt { padding: 8px 12px; min-height: 36px; border-radius: var(--r); border: 1px solid var(--line); background: var(--bg); font-size: 13px; color: var(--text); }
  .opt:hover:not(:disabled) { border-color: var(--acc); }
  .opt:disabled { cursor: default; }
  .opt.right { border-color: var(--acc); background: var(--acc-soft); font-weight: 700; }
  .opt.wrong { border-color: var(--acc2); background: var(--acc2-soft); }
  .why { font-size: 13px; color: var(--muted); line-height: 1.5; }
  .why.ok { color: var(--text); }
</style>
