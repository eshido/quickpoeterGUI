// Обёртки над командами бэкенда. Вне Tauri (обычный браузер, `npm run dev`)
// работают заглушки, чтобы интерфейс можно было смотреть и отлаживать без сборки.

import { invoke } from '@tauri-apps/api/core';
import type { StressInfo } from './analysis';

export const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export interface Rhyme { word: string; stress: number; syllables: number }
export interface PoemMeta { title: string; path: string; ext: string; modified: number }
export interface Snapshot { path: string; time: number; lines: number; preview: string }
export interface Classic { id: string; title: string; author: string; text: string }

const mem = new Map<string, string>();

export async function findStresses(words: string[]): Promise<StressInfo[]> {
  // Вне Tauri можно подложить словарь для отладки: window.__QP_MOCK_DICT__ = { слово: [индекс] }
  if (!inTauri) { const m = (window as unknown as { __QP_MOCK_DICT__?: Record<string, number[]> }).__QP_MOCK_DICT__; return words.map((w) => m?.[w] ?? []); }
  return invoke('find_stresses', { words });
}

export async function getRhymes(word: string, topN: number, mean: string | null, text: string[]): Promise<Rhyme[]> {
  if (!inTauri) return [];
  return invoke('get_rhymes', { word, topN, mean, text });
}

export interface LeveledRhyme extends Rhyme { level: 'exact' | 'approx' }
/** Рифмы по совпадению окончания из встроенного индекса (точные, затем приблизительные). */
export async function exactRhymes(word: string, stress: number | null, limit = 80): Promise<LeveledRhyme[]> {
  if (!inTauri) {
    const m = (window as unknown as { __QP_MOCK_RHYMES__?: Record<string, LeveledRhyme[]> }).__QP_MOCK_RHYMES__;
    return m?.[word] ?? [];
  }
  return invoke('exact_rhymes', { word, stress, limit });
}

export async function getThemes(): Promise<string[]> {
  if (!inTauri) return ['Art', 'Battle', 'Dark', 'Epic', 'Fear', 'Love'];
  return invoke('get_themes');
}

export async function defaultLibraryDir(): Promise<string> {
  if (!inTauri) return 'Документы/Quickpoeter';
  return invoke('default_library_dir');
}

export async function listPoems(dir: string): Promise<PoemMeta[]> {
  if (!inTauri) return [...mem.keys()].filter((k) => k.startsWith(dir)).map((p) => ({ path: p, title: p.split('/').pop()!.replace(/\.(md|txt)$/, ''), ext: p.endsWith('.txt') ? 'txt' : 'md', modified: 0 }));
  return invoke('list_poems', { dir });
}

export async function readText(path: string): Promise<string> {
  if (!inTauri) return mem.get(path) ?? '';
  return invoke('read_text', { path });
}

export async function writeText(path: string, text: string): Promise<void> {
  if (!inTauri) { mem.set(path, text); return; }
  return invoke('write_text', { path, text });
}

export async function writeBytes(path: string, bytes: Uint8Array): Promise<void> {
  if (!inTauri) return;
  return invoke('write_bytes', { path, bytes: Array.from(bytes) });
}

export async function createPoem(dir: string, title: string, ext: string, text: string): Promise<string> {
  if (!inTauri) { let n = 1; let p = ''; do { p = `${dir}/${title}${n > 1 ? ' ' + n : ''}.${ext}`; n++; } while (mem.has(p)); mem.set(p, text); return p; }
  return invoke('create_poem', { dir, title, ext, text });
}

export async function renamePoem(path: string, title: string): Promise<string> {
  if (!inTauri) { const t = mem.get(path) ?? ''; mem.delete(path); const np = path.replace(/[^/]+(\.\w+)$/, `${title}$1`); mem.set(np, t); return np; }
  return invoke('rename_poem', { path, title });
}

export async function addSnapshot(path: string, text: string): Promise<void> {
  if (!inTauri) return;
  return invoke('add_snapshot', { path, text });
}

export async function listSnapshots(path: string): Promise<Snapshot[]> {
  if (!inTauri) return [];
  return invoke('list_snapshots', { path });
}

export async function loadSettings(): Promise<Record<string, unknown>> {
  try {
    const raw = inTauri ? await invoke<string>('load_settings') : (localStorage.getItem('qp-settings') ?? '{}');
    return JSON.parse(raw);
  } catch { return {}; }
}

export async function saveSettings(s: object): Promise<void> {
  const json = JSON.stringify(s, null, 2);
  if (!inTauri) { try { localStorage.setItem('qp-settings', json); } catch { /* недоступно */ } return; }
  return invoke('save_settings', { json });
}

export async function listClassics(): Promise<Classic[]> {
  if (!inTauri) return [{ id: 'demo', title: 'К ***', author: 'Александр Пушкин, 1825', text: 'Я помню чудное мгновенье:\nПередо мной явилась ты,\nКак мимолетное виденье,\nКак гений чистой красоты.' }];
  return invoke('list_classics');
}

export async function pickFolder(current?: string): Promise<string | null> {
  if (!inTauri) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const r = await open({ directory: true, multiple: false, defaultPath: current });
  return typeof r === 'string' ? r : null;
}

export async function pickSavePath(defaultName: string, ext: string, label: string): Promise<string | null> {
  if (!inTauri) return null;
  const { save } = await import('@tauri-apps/plugin-dialog');
  return save({ defaultPath: defaultName, filters: [{ name: label, extensions: [ext] }] });
}

/** Масштаб всего окна (как Ctrl +/− в браузере). */
export async function setZoom(scale: number): Promise<void> {
  if (!inTauri) { document.documentElement.style.setProperty('zoom', String(scale)); return; }
  const { getCurrentWebview } = await import('@tauri-apps/api/webview');
  await getCurrentWebview().setZoom(scale);
}
