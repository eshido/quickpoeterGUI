<script lang="ts">
  import { app } from '../lib/state.svelte';
  import { ACCENT, setStress, wordAt, LEVEL_RU, type Line } from '../lib/analysis';
  import { lineHeightPx } from '../lib/theme';

  let ta: HTMLTextAreaElement | undefined = $state();
  let wrap: HTMLDivElement | undefined = $state();

  const VOW = 'аеёиоуыэюя';
  const ASSON_L: Record<string, string> = { 'о': '#C2410C', 'ё': '#C2410C', 'а': '#A15C07', 'я': '#A15C07', 'э': '#4D7C0F', 'е': '#4D7C0F', 'у': '#0369A1', 'ю': '#0369A1', 'и': '#047857', 'ы': '#7E22CE' };
  const ASSON_D: Record<string, string> = { 'о': '#FF9A6B', 'ё': '#FF9A6B', 'а': '#F5B84A', 'я': '#F5B84A', 'э': '#A7D86A', 'е': '#A7D86A', 'у': '#6CC4FF', 'ю': '#6CC4FF', 'и': '#5EE0B0', 'ы': '#D3A0FF' };
  const LETTER_COLORS = ['var(--acc2)', 'var(--acc)', 'color-mix(in srgb, var(--acc2) 55%, var(--text))', 'color-mix(in srgb, var(--acc) 55%, var(--text))'];

  interface Seg { t: string; cls: string; color?: string }

  /** Разбивает строку на куски для слоя подсветки (символы текста совпадают с textarea один в один). */
  function segments(l: Line): Seg[] {
    const hl = app.settings.highlight;
    const sylAt = new Map<number, number>();
    l.syls.forEach((s, i) => sylAt.set(s.pos, i));
    const unknownRanges = l.words.filter((w) => w.source === 'unknown').map((w) => [w.start, w.end]);
    const inUnknown = (i: number) => unknownRanges.some(([a, b]) => i >= a && i < b);
    const out: Seg[] = [];
    let buf = ''; let bufCls = '';
    const flush = () => { if (buf) out.push({ t: buf, cls: bufCls }); buf = ''; };
    for (let i = 0; i < l.text.length; i++) {
      const ch = l.text[i];
      const si = sylAt.get(i);
      if (si !== undefined && VOW.includes(ch.toLowerCase())) {
        flush();
        const t = ch;
        const manualAccent = l.text[i + 1] === ACCENT;
        if (manualAccent) i++;
        const s = l.syls[si];
        const cell = l.cells[si];
        const cls: string[] = ['v'];
        let color: string | undefined;
        if (hl === 'stress' && s.kind === 'P') cls.push('st', 'mk-' + app.tokens.mark);
        if (hl === 'asson') { color = (app.dark ? ASSON_D : ASSON_L)[ch.toLowerCase()]; if (s.kind === 'P') cls.push('ul'); }
        if (app.settings.markDeviations && cell === 'viol') cls.push('viol');
        if (inUnknown(i)) cls.push('unk');
        out.push({ t, cls: cls.join(' '), color });
        // Знак ударения остаётся в тексте (ширина строки та же, что в поле ввода), но сам не рисуется —
        // вместо него наша отметка над гласной
        if (manualAccent) out.push({ t: ACCENT, cls: 'acc-hidden' });
      } else {
        const cls = inUnknown(i) ? 'unk' : '';
        if (cls !== bufCls) { flush(); bufCls = cls; }
        buf += ch;
      }
    }
    flush();
    return out;
  }

  const rendered = $derived(app.poem.lines.map((l) => ({ l, segs: segments(l) })));
  const letterColor = (letter: string) => {
    const idx = 'АБВГДЕЖЗИКЛМНОПРСТ'.indexOf(letter.toUpperCase());
    return LETTER_COLORS[(idx < 0 ? 0 : idx) % LETTER_COLORS.length];
  };

  function onInput() {
    if (!ta) return;
    app.setText(ta.value);
    app.caret = ta.selectionStart;
    ensureCaretVisible();
  }
  function onSelect() { if (ta) app.caret = ta.selectionStart; }

  function ensureCaretVisible() {
    if (!ta || !wrap) return;
    const lineIdx = ta.value.slice(0, ta.selectionStart).split('\n').length - 1;
    const lh = lineHeightPx(app.tokens);
    const taTop = ta.getBoundingClientRect().top - wrap.getBoundingClientRect().top + wrap.scrollTop;
    const y = taTop + lineIdx * lh;
    if (y < wrap.scrollTop + 8) wrap.scrollTop = y - 8;
    else if (y + lh > wrap.scrollTop + wrap.clientHeight - 8) wrap.scrollTop = y + lh - wrap.clientHeight + 8;
  }

  /** Заменяет диапазон текста с сохранением истории отмены (Ctrl+Z). */
  function replaceRange(start: number, end: number, insert: string, caretAfter?: number) {
    if (!ta || app.readonly) return;
    ta.focus();
    ta.setSelectionRange(start, end);
    const ok = document.execCommand('insertText', false, insert);
    if (!ok) { ta.setRangeText(insert, start, end, 'end'); }
    if (caretAfter !== undefined) ta.setSelectionRange(caretAfter, caretAfter);
    onInput();
  }

  /** Ctrl+' — ударение на гласную перед курсором (или ближайшую слева в слове); повтор снимает. */
  export function stressAtCaret() {
    if (!ta) return;
    const pos = ta.selectionStart;
    const w = wordAt(ta.value, pos);
    if (!w) return;
    const bareIdx: number[] = [];
    let k = -1; let target = -1;
    for (let i = 0; i < w.text.length; i++) {
      if (VOW.includes(w.text[i].toLowerCase())) { k++; bareIdx.push(w.start + i); if (w.start + i < pos) target = k; }
    }
    if (target < 0) target = 0;
    if (!bareIdx.length) return;
    const r = setStress(ta.value, w.start, w.end, target);
    replaceRange(w.start, w.end, r.text.slice(w.start, w.end + r.delta), pos + Math.max(0, r.delta));
  }

  /** Ударение на гласную № i в слове под курсором (из правой панели). */
  export function stressVowel(i: number) {
    if (!ta) return;
    const pos = app.caret;
    const w = wordAt(ta.value, pos);
    if (!w) return;
    const r = setStress(ta.value, w.start, w.end, i);
    replaceRange(w.start, w.end, r.text.slice(w.start, w.end + r.delta), pos + Math.max(0, r.delta));
  }

  /** Вставка слова из списка рифм на место курсора. */
  export function insertWord(word: string) {
    if (!ta || app.readonly) return;
    const s = ta.selectionStart, e = ta.selectionEnd;
    const before = ta.value[s - 1];
    const ins = (before && !/\s/.test(before) ? ' ' : '') + word;
    replaceRange(s, e, ins, s + ins.length);
  }

  // Подстраиваем высоту textarea под текст, чтобы прокручивалась вся страница стиха
  const lineCount = $derived(app.text.split('\n').length);
  // Ширина колонки ритма — по самой длинной строке (квадрат 8 px + зазор 3 px на слог)
  const rhythmW = $derived(Math.max(104, Math.max(0, ...app.poem.lines.map((l) => l.syls.length)) * 11 + 4));
</script>

<div class="wrap scroll" bind:this={wrap}>
  <div class="paper">
    <div class="grid" style:--n={lineCount}>
      <div class="col gutter" aria-hidden="true">
        <div class="hcell r">Слог</div>
        {#each app.poem.lines as l}<div class="row">{l.syls.length || ''}</div>{/each}
      </div>
      <div class="col text">
        <div class="hcell">Текст</div>
        <div class="layer">
          <div class="overlay" aria-hidden="true">
            {#each rendered as r}
              <div class="row line">{#each r.segs as s}<span class={s.cls} style:color={s.color}>{s.t}</span>{/each}{#if !r.l.text}&#8203;{/if}</div>
            {/each}
            {#if !app.text}<div class="placeholder">Начните писать стихотворение…</div>{/if}
          </div>
          <textarea bind:this={ta} value={app.text} oninput={onInput} onkeyup={onSelect} onclick={onSelect} onselect={onSelect}
            readonly={app.readonly} spellcheck="false" wrap="off" aria-label="Текст стихотворения"
            style:height="calc(var(--line-h) * {lineCount})"></textarea>
        </div>
      </div>
      <div class="col endc" aria-hidden="true">
        <div class="hcell c">Оконч.</div>
        {#each app.poem.lines as l}<div class="row c end">{l.blank ? '' : l.end}</div>{/each}
      </div>
      <div class="col letters" aria-hidden="true">
        <div class="hcell c">Рифма</div>
        {#each app.poem.lines as l}
          <div class="row c">
            {#if l.letter}
              <span class="rb" class:alone={!l.partner} class:weak={l.rlevel === 'weak'} style:--lc={letterColor(l.letter)} title={l.partner ? LEVEL_RU[l.rlevel ?? 'exact'] + ' рифма' : 'Без пары'}>{l.letter}</span>
            {/if}
          </div>
        {/each}
      </div>
      <div class="col rhythm" aria-hidden="true" style:width="{rhythmW}px">
        <div class="hcell">Ритм</div>
        {#each app.poem.lines as l}
          <div class="row cells">
            {#each l.cells as c}<i class="cell {c}" class:nopyr={!app.settings.showPyrrhic}></i>{/each}
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>

<style>
  .wrap { flex: 1; overflow: auto; background: var(--bg); }
  .paper { width: max-content; min-width: 100%; padding: 32px 28px 80px; }
  .hcell { height: 28px; display: flex; align-items: flex-start; font-size: 11px; font-weight: 600; color: var(--muted); white-space: nowrap; }
  .hcell.r { justify-content: flex-end; }
  .hcell.c { justify-content: center; }
  .grid { display: flex; gap: 12px; align-items: flex-start; width: 100%; }
  .col { display: flex; flex-direction: column; flex-shrink: 0; }
  .row { height: var(--line-h); display: flex; align-items: center; white-space: pre; }
  .gutter { width: 26px; }
  .gutter .row { justify-content: flex-end; font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .text { flex: 1 0 auto; min-width: 240px; }
  .layer { position: relative; width: max-content; min-width: 100%; }
  .overlay, textarea { font-family: var(--font); font-size: var(--size); letter-spacing: var(--ls); line-height: var(--line-h); tab-size: 4; font-kerning: normal; font-variant-ligatures: none; }
  .overlay { color: var(--text); padding: 0 4px 0 2px; }
  .overlay .line { display: block; height: var(--line-h); }
  textarea {
    position: absolute; inset: 0; width: 100%; padding: 0 4px 0 2px; margin: 0; border: 0; outline: none; resize: none; overflow: hidden;
    background: transparent; color: transparent; caret-color: var(--text); white-space: pre;
  }
  textarea::selection { background: color-mix(in srgb, var(--acc) 35%, transparent); color: transparent; }
  .placeholder { position: absolute; top: 0; left: 2px; color: var(--muted); pointer-events: none; }

  /* Подсветка гласных: только цвет и фон, без изменения ширины символов (иначе курсор разъедется) */
  .v { border-radius: 3px; position: relative; }
  .st { color: var(--acc); background: transparent; }
  .st.mk-acute, .st.mk-fill { background: var(--acc-soft); }
  .st.mk-under { text-decoration: underline; text-decoration-thickness: 3px; text-underline-offset: 0.28em; }
  .st.mk-acute::after, .st.mk-bar::after { content: ''; position: absolute; left: 50%; height: 3px; border-radius: 2px; background: var(--acc); pointer-events: none; }
  .st.mk-acute::after { top: 0.02em; width: 0.34em; transform: translateX(-30%) rotate(-28deg); }
  .st.mk-bar::after { top: 0.06em; width: 0.42em; transform: translateX(-50%); }
  .acc-hidden { color: transparent; }
  .ul { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 0.28em; }
  .viol { text-decoration: underline wavy var(--acc2); text-decoration-thickness: 1.5px; text-underline-offset: 0.3em; }
  .unk { text-decoration: underline dotted var(--muted); text-underline-offset: 0.32em; }

  .rhythm { flex-shrink: 0; }
  .cells { gap: 3px; }
  .cell { display: inline-block; width: 8px; height: 8px; border-radius: var(--dot-r); border: 2px solid var(--line); flex-shrink: 0; }
  .rhythm { padding-left: 8px; }
  .cell.stress { background: var(--acc); border-color: var(--acc); }
  .cell.mono { background: color-mix(in srgb, var(--acc) 45%, transparent); border-color: var(--acc); }
  .cell.strong { border-color: var(--acc); opacity: .5; }
  .cell.strong.nopyr { border-color: var(--line); opacity: 1; }
  .cell.viol { background: var(--acc2); border-color: var(--acc2); }
  .cell.unknown { border-style: dotted; border-color: var(--muted); }
  .endc, .letters { width: 40px; }
  .c { justify-content: center; }
  .end { font-size: 12px; font-weight: 600; color: var(--muted); }
  .rb { display: inline-flex; align-items: center; justify-content: center; min-width: 24px; height: 24px; padding: 0 4px; border-radius: var(--r); font-size: 12px; font-weight: 700;
    color: var(--lc); background: color-mix(in srgb, var(--lc) 20%, transparent); }
  .rb.alone { background: transparent; color: var(--muted); border: 1px dashed var(--line); }
  .rb.weak { background: transparent; color: var(--lc); border: 1px dashed var(--lc); }
</style>
