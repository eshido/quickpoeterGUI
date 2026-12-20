<script lang="ts">
  import { app } from '../../lib/state.svelte';
  import * as api from '../../lib/api';
  import { cellSymbol, stripStressMarks, withStressMarks, ACCENT } from '../../lib/analysis';

  type Fmt = 'md' | 'txt' | 'pdf' | 'docx';
  let fmt = $state<Fmt>('md');
  let stress = $state(true);
  let rhythm = $state(false);
  let letters = $state(false);
  let colors = $state(true);
  let busy = $state(false);

  const fmts: { k: Fmt; label: string }[] = [{ k: 'md', label: 'Markdown .md' }, { k: 'txt', label: 'Текст .txt' }, { k: 'pdf', label: 'PDF (печать)' }, { k: 'docx', label: 'Word .docx' }];

  function lines(): string[] {
    const base = stress ? withStressMarks(app.poem) : stripStressMarks(app.text);
    const src = base.split('\n');
    if (!rhythm && !letters) return src;
    const width = Math.max(...src.map((s) => s.replace(/\u0301/g, '').length));
    return src.map((s, i) => {
      const l = app.poem.lines[i];
      if (!l || l.blank) return s;
      const extra = [rhythm ? l.cells.map(cellSymbol).join('') : '', letters ? l.letter : ''].filter(Boolean).join('  ');
      return s + ' '.repeat(Math.max(2, width - s.replace(/\u0301/g, '').length + 4)) + extra;
    });
  }

  function esc(s: string) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function printPdf() {
    const t = app.tokens;
    const VOW = 'аеёиоуыэюяАЕЁИОУЫЭЮЯ';
    const body = lines().map((ln) => {
      let html = '';
      for (let i = 0; i < ln.length; i++) {
        const c = ln[i];
        if (colors && VOW.includes(c) && ln[i + 1] === ACCENT) { html += `<b style="color:${t.acc}">${c}${ACCENT}</b>`; i++; }
        else html += esc(c);
      }
      return `<div class="l">${html || '&nbsp;'}</div>`;
    }).join('');
    const doc = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>${esc(app.title)}</title>
      <style>@page{margin:20mm} body{font-family:${getComputedStyle(document.documentElement).getPropertyValue('--font')};font-size:14pt;color:#111}
      h1{font-size:18pt;margin:0 0 14pt} .l{white-space:pre;line-height:1.6}</style></head>
      <body><h1>${esc(app.title)}</h1>${body}</body></html>`;
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(fr);
    fr.contentDocument!.open(); fr.contentDocument!.write(doc); fr.contentDocument!.close();
    setTimeout(() => { fr.contentWindow!.focus(); fr.contentWindow!.print(); setTimeout(() => fr.remove(), 1000); }, 300);
  }

  async function exportDocx(path: string) {
    const { Document, Packer, Paragraph, TextRun, HeadingLevel } = await import('docx');
    const VOW = 'аеёиоуыэюяАЕЁИОУЫЭЮЯ';
    const acc = app.tokens.acc.replace('#', '');
    const paras = lines().map((ln) => {
      const runs: InstanceType<typeof TextRun>[] = [];
      let buf = '';
      for (let i = 0; i < ln.length; i++) {
        const c = ln[i];
        if (colors && VOW.includes(c) && ln[i + 1] === ACCENT) {
          if (buf) { runs.push(new TextRun(buf)); buf = ''; }
          runs.push(new TextRun({ text: c + ACCENT, bold: true, color: acc })); i++;
        } else buf += c;
      }
      if (buf) runs.push(new TextRun(buf));
      return new Paragraph({ children: runs, spacing: { after: 0, line: 360 } });
    });
    const doc = new Document({ sections: [{ children: [new Paragraph({ text: app.title, heading: HeadingLevel.HEADING_1 }), ...paras] }] });
    const blob = await Packer.toBlob(doc);
    await api.writeBytes(path, new Uint8Array(await blob.arrayBuffer()));
  }

  async function run() {
    if (fmt === 'pdf') { printPdf(); return; }
    busy = true;
    try {
      const ext = fmt;
      const path = await api.pickSavePath(`${app.title}.${ext}`, ext, fmts.find((f) => f.k === fmt)!.label);
      if (!path) { if (!api.inTauri) app.notify('Экспорт в файл работает в установленной программе'); return; }
      if (fmt === 'docx') await exportDocx(path);
      else {
        const body = lines().join('\n');
        await api.writeText(path, fmt === 'md' ? `# ${app.title}\n\n${body}\n` : body + '\n');
      }
      app.notify('Экспортировано: ' + path.split(/[\\/]/).pop());
    } catch (e) { app.notify('Ошибка экспорта: ' + e); }
    finally { busy = false; }
  }
</script>

<div class="sec-h"><span>Формат</span></div>
<div class="pad grid2">
  {#each fmts as f}<button class="tile" aria-pressed={fmt === f.k} onclick={() => (fmt = f.k)}>{f.label}</button>{/each}
</div>
<div class="sec-h"><span>Содержимое</span></div>
<label class="check"><input type="checkbox" bind:checked={stress} />Знаки ударения во всех словах</label>
<label class="check"><input type="checkbox" bind:checked={rhythm} />Схема ритма у строк</label>
<label class="check"><input type="checkbox" bind:checked={letters} />Буквы рифмовки</label>
{#if fmt === 'pdf' || fmt === 'docx'}<label class="check"><input type="checkbox" bind:checked={colors} />Выделять ударные гласные цветом</label>{/if}
<div class="pad" style="padding-top: 12px">
  <button class="btn-primary wide" onclick={run} disabled={busy}>{fmt === 'pdf' ? 'Печать / сохранить как PDF' : busy ? 'Экспорт…' : 'Экспортировать'}</button>
</div>
{#if fmt === 'pdf'}<div class="empty">Откроется окно печати Windows. Выберите принтер «Microsoft Print to PDF» или «Сохранить как PDF».</div>{/if}
