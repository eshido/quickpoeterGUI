// Глобальное состояние приложения (Svelte 5 runes).

import * as api from './api';
import { analyze, wordsToLookup, type Poem, type StressDict } from './analysis';
import { applyTokens, buildTokens, resolveDark, type CustomTokens, type Mode, type StyleKey, type Tokens } from './theme';

export type Panel = 'editor' | 'library' | 'theory' | 'rhymes' | 'analysis' | 'history' | 'export' | 'help' | 'settings';
export type Highlight = 'stress' | 'asson' | 'none';

export interface SavedStyle { name: string; style: StyleKey; custom: CustomTokens }

export interface Settings {
  style: StyleKey; mode: Mode; custom: CustomTokens; savedStyles: SavedStyle[];
  libraryDir: string; defaultExt: 'md' | 'txt';
  autosave: boolean; snapshotOnSave: boolean; markDeviations: boolean; showPyrrhic: boolean;
  highlight: Highlight; panel: Panel; lastFile: string | null; zoom: number;
}

const DEFAULTS: Settings = {
  style: 'minimal', mode: 'dark', custom: {}, savedStyles: [],
  libraryDir: '', defaultExt: 'md',
  autosave: true, snapshotOnSave: true, markDeviations: true, showPyrrhic: true,
  highlight: 'stress', panel: 'library', lastFile: null, zoom: 1
};

class App {
  settings = $state<Settings>({ ...DEFAULTS });
  ready = $state(false);

  // Документ
  path = $state<string | null>(null);
  title = $state('Без названия');
  text = $state('');
  savedText = $state('');
  readonly = $state(false);
  dirty = $derived(this.text !== this.savedText);
  saving = $state(false);

  // Интерфейс
  menuOpen = $state(false);
  customOpen = $state(false);
  caret = $state(0);
  toast = $state<string | null>(null);
  rhymeQuery = $state('');
  libraryVersion = $state(0);

  // Словарь ударений: обычная Map + счётчик версий для реактивности
  private dict: StressDict = new Map();
  dictVersion = $state(0);
  dictReady = $state(false);

  dark = $derived(resolveDark(this.settings.mode));
  tokens = $derived<Tokens>(buildTokens(this.settings.style, this.dark, this.settings.custom));
  poem = $derived.by<Poem>(() => { void this.dictVersion; return analyze(this.text, this.dict); });

  async init() {
    const saved = await api.loadSettings();
    this.settings = { ...DEFAULTS, ...(saved as Partial<Settings>) };
    if (!this.settings.libraryDir) this.settings.libraryDir = await api.defaultLibraryDir();
    if (this.settings.zoom !== 1) api.setZoom(this.settings.zoom).catch(() => {});
    if (this.settings.lastFile) {
      try { await this.open(this.settings.lastFile); } catch { this.settings.lastFile = null; }
    }
    if (!this.path) {
      const classics = await api.listClassics();
      const first = classics[0];
      if (first) this.openText(first.text, first.title, true);
    }
    this.ready = true;
    window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (this.settings.mode === 'system') this.settings = { ...this.settings };
    });
    setInterval(() => { if (this.settings.autosave && this.dirty && !this.readonly) this.save(false); }, 30000);
    this.lookup();
  }

  persist() {
    api.saveSettings($state.snapshot(this.settings));
  }

  update(p: Partial<Settings>) {
    this.settings = { ...this.settings, ...p };
    this.persist();
  }

  /** Масштаб окна: шаг 10 %, от 50 до 200 %. delta = 0 — сброс. */
  zoomBy(delta: number) {
    const next = delta === 0 ? 1 : Math.min(2, Math.max(0.5, Math.round((this.settings.zoom + delta) * 10) / 10));
    if (next === this.settings.zoom && delta !== 0) return;
    this.update({ zoom: next });
    api.setZoom(next).catch((e) => this.notify('Не удалось изменить масштаб: ' + e));
    this.notify('Масштаб ' + Math.round(next * 100) + ' %');
  }

  setCustom(k: keyof Tokens, v: unknown) {
    this.update({ custom: { ...this.settings.custom, [k]: v } });
  }

  applyTheme() {
    applyTokens(this.tokens, this.dark);
  }

  // ---------- Словарь ----------
  private lookupTimer: number | undefined;
  scheduleLookup() {
    clearTimeout(this.lookupTimer);
    this.lookupTimer = window.setTimeout(() => this.lookup(), 200);
  }
  async lookup() {
    const missing = wordsToLookup(this.text).filter((w) => !this.dict.has(w));
    if (!missing.length) { this.dictReady = true; return; }
    try {
      const res = await api.findStresses(missing);
      missing.forEach((w, i) => this.dict.set(w, res[i] ?? []));
      this.dictReady = true;
      this.dictVersion++;
    } catch (e) { this.notify('Словарь ещё загружается…'); setTimeout(() => this.lookup(), 1500); }
  }

  // ---------- Файлы ----------
  openText(text: string, title: string, readonly = false) {
    this.path = null; this.title = title; this.text = text; this.savedText = readonly ? text : '';
    this.readonly = readonly;
    if (readonly) this.savedText = text;
    this.scheduleLookup();
  }

  async open(path: string) {
    if (this.dirty && this.path) await this.save(false);
    const text = await api.readText(path);
    this.path = path;
    this.title = path.split(/[\\/]/).pop()!.replace(/\.(md|txt)$/i, '');
    this.text = text; this.savedText = text; this.readonly = false;
    this.update({ lastFile: path });
    this.scheduleLookup();
  }

  async newPoem(ext?: 'md' | 'txt') {
    if (this.dirty && this.path) await this.save(false);
    const e = ext ?? this.settings.defaultExt;
    const p = await api.createPoem(this.settings.libraryDir, 'Без названия', e, '');
    this.libraryVersion++;
    await this.open(p);
  }

  /** Делает из открытой классики (или несохранённого текста) свою копию в библиотеке. */
  async saveAsCopy() {
    const p = await api.createPoem(this.settings.libraryDir, this.title, this.settings.defaultExt, this.text);
    this.libraryVersion++;
    await this.open(p);
    this.notify('Копия сохранена в библиотеке');
  }

  async save(manual = true) {
    if (this.readonly) { if (manual) await this.saveAsCopy(); return; }
    if (this.saving) return;
    this.saving = true;
    try {
      if (!this.path) {
        const first = this.text.split('\n').find((l) => l.trim())?.trim().slice(0, 40) || 'Без названия';
        this.path = await api.createPoem(this.settings.libraryDir, first.replace(/[.,:;!?…—-]+$/, ''), this.settings.defaultExt, this.text);
        this.title = this.path.split(/[\\/]/).pop()!.replace(/\.(md|txt)$/i, '');
        this.update({ lastFile: this.path });
        this.libraryVersion++;
      } else {
        await api.writeText(this.path, this.text);
      }
      this.savedText = this.text;
      if (this.settings.snapshotOnSave) await api.addSnapshot(this.path, this.text);
      if (manual) this.notify('Сохранено');
    } catch (e) {
      this.notify('Не удалось сохранить: ' + e);
    } finally { this.saving = false; }
  }

  async rename(title: string) {
    if (!this.path || !title.trim()) return;
    try {
      const np = await api.renamePoem(this.path, title.trim());
      this.path = np; this.title = title.trim();
      this.update({ lastFile: np });
      this.libraryVersion++;
    } catch (e) { this.notify(String(e)); }
  }

  setText(t: string) {
    this.text = t;
    this.scheduleLookup();
  }

  private toastTimer: number | undefined;
  notify(msg: string) {
    this.toast = msg;
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast = null), 2600);
  }
}

export const app = new App();
