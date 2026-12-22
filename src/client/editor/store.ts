/**
 * Editor state container. Holds the cue list (immutable, start-sorted), selection, quality results, search
 * state and project info. Mutations go through commit() so every edit is undoable. Listeners receive the set
 * of changed areas once per microtask; renderers then batch DOM work into animation frames.
 */
import type { Cue, DocumentMeta, QualityIssue, QualityReport, SubtitleFormat } from '../../core';
import { History } from './history';
import { maxDuration, overlappingIds } from './ops';
import type { Match } from './search';

export type Change = 'cues' | 'selection' | 'quality' | 'search' | 'doc' | 'history' | 'project';

interface Snapshot { cues: readonly Cue[]; selection: string[]; active: string | null }

export interface CommitOptions {
  /** New selection (ids). Defaults to keeping the current selection (minus removed cues). */
  select?: string[];
  active?: string | null;
  /** Merge with the previous commit when it used the same key within 1.5 s. */
  coalesce?: string;
}

export interface ProjectInfo { id: string | null; name: string | null; autosave: boolean; videoName?: string; savedAt?: number }

export class EditorStore {
  cues: readonly Cue[] = [];
  selection = new Set<string>();
  active: string | null = null;
  anchor: string | null = null;
  format: SubtitleFormat = 'srt';
  meta: DocumentMeta = {};
  /** Source subtitle file name (used for export names). */
  name = '';
  dirty = false;
  /** Increments on every cue change. */
  version = 0;
  maxDur = 0;
  overlaps = new Set<string>();
  quality: { report: QualityReport | null; byId: Map<string, QualityIssue[]>; version: number } = { report: null, byId: new Map(), version: -1 };
  search: { query: string; caseSensitive: boolean; matches: Match[]; current: number; ids: Set<string> } = { query: '', caseSensitive: false, matches: [], current: -1, ids: new Set() };
  project: ProjectInfo = { id: null, name: null, autosave: false };
  readonly history = new History<Snapshot>({ cues: [], selection: [], active: null }, { limit: 200 });

  private index = new Map<string, number>();
  private listeners = new Set<(changes: Set<Change>) => void>();
  private pending = new Set<Change>();
  private flushQueued = false;

  on(listener: (changes: Set<Change>) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(...changes: Change[]): void {
    for (const c of changes) this.pending.add(c);
    if (this.flushQueued) return;
    this.flushQueued = true;
    queueMicrotask(() => {
      this.flushQueued = false;
      const batch = new Set(this.pending);
      this.pending.clear();
      for (const l of this.listeners) l(batch);
    });
  }

  private setCues(cues: readonly Cue[]): void {
    this.cues = cues;
    this.version++;
    this.index = new Map(cues.map((c, i) => [c.id, i]));
    this.maxDur = maxDuration(cues);
    this.overlaps = overlappingIds(cues);
    // Drop selection entries for cues that no longer exist.
    for (const id of this.selection) if (!this.index.has(id)) this.selection.delete(id);
    if (this.active && !this.index.has(this.active)) this.active = null;
    if (this.anchor && !this.index.has(this.anchor)) this.anchor = null;
  }

  private snapshot(): Snapshot { return { cues: this.cues, selection: [...this.selection], active: this.active }; }

  load(doc: { cues: Cue[]; meta: DocumentMeta; format: SubtitleFormat; name: string }): void {
    this.selection.clear(); this.active = null; this.anchor = null;
    this.setCues(doc.cues);
    this.meta = doc.meta; this.format = doc.format; this.name = doc.name;
    this.dirty = false;
    this.history.reset(this.snapshot());
    this.emit('cues', 'selection', 'doc', 'history');
  }

  commit(label: string, cues: readonly Cue[], options: CommitOptions = {}): void {
    this.setCues(cues);
    if (options.select) {
      this.selection = new Set(options.select.filter(id => this.index.has(id)));
      this.active = options.active !== undefined ? options.active : options.select[options.select.length - 1] ?? null;
      this.anchor = this.active;
    } else if (options.active !== undefined) this.active = options.active;
    this.history.push(this.snapshot(), label, options.coalesce);
    this.dirty = true;
    this.emit('cues', 'selection', 'history');
  }

  /** Stop merging further commits into the last undo step. */
  seal(): void { this.history.seal(); }

  private restore(s: Snapshot): void {
    this.setCues(s.cues);
    this.selection = new Set(s.selection.filter(id => this.index.has(id)));
    this.active = s.active && this.index.has(s.active) ? s.active : null;
    this.anchor = this.active;
    this.dirty = true;
    this.emit('cues', 'selection', 'history');
  }

  undo(): string | null {
    const r = this.history.undo();
    if (!r) return null;
    this.restore(r.state);
    return r.label;
  }

  redo(): string | null {
    const r = this.history.redo();
    if (!r) return null;
    this.restore(r.state);
    return r.label;
  }

  /* ---------- lookups ---------- */
  indexOf(id: string | null): number { return id === null ? -1 : this.index.get(id) ?? -1; }
  get(id: string | null): Cue | undefined { const i = this.indexOf(id); return i >= 0 ? this.cues[i] : undefined; }
  activeCue(): Cue | undefined { return this.get(this.active); }
  activeIndex(): number { return this.indexOf(this.active); }
  selectedIndexes(): number[] { return [...this.selection].map(id => this.index.get(id) ?? -1).filter(i => i >= 0).sort((a, b) => a - b); }
  /** Selected ids, or the active cue when nothing is explicitly selected. */
  targetIds(): Set<string> {
    if (this.selection.size) return new Set(this.selection);
    return this.active ? new Set([this.active]) : new Set();
  }

  /* ---------- selection (not part of undo history) ---------- */
  private syncSelection(): void {
    this.history.replace(this.snapshot());
    this.emit('selection');
  }

  select(ids: string[], active: string | null = ids[ids.length - 1] ?? null): void {
    this.selection = new Set(ids.filter(id => this.index.has(id)));
    this.active = active && this.index.has(active) ? active : null;
    this.anchor = this.active;
    this.syncSelection();
  }

  toggle(id: string): void {
    if (this.selection.has(id)) {
      this.selection.delete(id);
      if (this.active === id) this.active = [...this.selection].pop() ?? null;
    } else { this.selection.add(id); this.active = id; }
    this.anchor = id;
    this.syncSelection();
  }

  /** Shift+click: select from the anchor to id (inclusive). */
  selectRange(id: string, additive = false): void {
    const from = this.indexOf(this.anchor ?? this.active);
    const to = this.indexOf(id);
    if (to < 0) return;
    if (from < 0) { this.select([id]); return; }
    const [a, b] = from < to ? [from, to] : [to, from];
    const ids = this.cues.slice(a, b + 1).map(c => c.id);
    this.selection = new Set(additive ? [...this.selection, ...ids] : ids);
    this.active = id;
    this.syncSelection();
  }

  selectAll(): void {
    this.selection = new Set(this.cues.map(c => c.id));
    if (!this.active && this.cues.length) this.active = this.cues[0].id;
    this.syncSelection();
  }

  setQuality(report: QualityReport | null, byId: Map<string, QualityIssue[]>, version: number): void {
    this.quality = { report, byId, version };
    this.emit('quality');
  }

  setSearch(next: Partial<EditorStore['search']>): void {
    this.search = { ...this.search, ...next };
    this.search.ids = new Set(this.search.matches.map(m => m.id));
    this.emit('search');
  }

  setProject(next: Partial<ProjectInfo>): void {
    this.project = { ...this.project, ...next };
    this.emit('project');
  }

  markSaved(): void { this.dirty = false; this.emit('project'); }
}
