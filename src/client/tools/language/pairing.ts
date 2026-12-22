/**
 * Editable pairing model for bilingual subtitles. Every primary cue is one row; secondary cues that are
 * not paired with any primary cue appear as their own rows, so no text is ever lost silently.
 * Pure logic (no DOM) so it stays easy to reason about.
 */
import type { AlignmentRow, Cue } from '../../../core';

export type RowStatus = 'matched' | 'offset' | 'manual' | 'shared' | 'primary-only' | 'secondary-only';

export interface ViewRow {
  key: string;
  kind: 'pair' | 'primary' | 'secondary';
  p?: number;
  s?: number;
  deltaMs?: number;
  start: number;
  status: RowStatus;
  /** Only meaningful for unmatched rows: include as its own cue. */
  keep: boolean;
}

export interface PairingStats { pairs: number; primaryOnly: number; secondaryOnly: number; manual: number }

export class Pairing {
  /** Secondary index paired with each primary cue (undefined = unmatched). */
  pairOf: (number | undefined)[];
  readonly manual = new Set<number>();
  readonly dropPrimary = new Set<number>();
  readonly dropSecondary = new Set<number>();

  constructor(readonly primary: Cue[], readonly secondary: Cue[], rows: AlignmentRow[], keepUnmatched: boolean) {
    this.pairOf = new Array<number | undefined>(primary.length).fill(undefined);
    for (const row of rows) {
      const p = row.primary, s = row.secondary;
      if (p === undefined || s === undefined) continue;
      if (p < 0 || p >= primary.length || s < 0 || s >= secondary.length) continue;
      if (this.pairOf[p] === undefined) this.pairOf[p] = s;
    }
    this.setKeepAll(keepUnmatched);
  }

  setKeepAll(keep: boolean): void {
    this.dropPrimary.clear();
    this.dropSecondary.clear();
    if (keep) return;
    this.primary.forEach((_, i) => this.dropPrimary.add(i));
    this.secondary.forEach((_, i) => this.dropSecondary.add(i));
  }

  get hasManualChanges(): boolean { return this.manual.size > 0; }

  private clampS(s: number): number { return Math.max(0, Math.min(this.secondary.length - 1, s)); }

  /** Secondary cue whose start is closest to the primary cue's start. */
  nearestSecondary(p: number): number {
    const start = this.primary[p].start;
    let best = 0, bestDelta = Infinity;
    for (let i = 0; i < this.secondary.length; i++) {
      const d = Math.abs(this.secondary[i].start - start);
      if (d < bestDelta) { best = i; bestDelta = d; }
    }
    return best;
  }

  /** Candidate secondary cues for the pairing select (nearby indexes + current). */
  candidates(p: number, radius = 3): number[] {
    if (!this.secondary.length) return [];
    const anchor = this.pairOf[p] ?? this.nearestSecondary(p);
    const out: number[] = [];
    for (let s = Math.max(0, anchor - radius); s <= Math.min(this.secondary.length - 1, anchor + radius); s++) out.push(s);
    return out;
  }

  set(p: number, s: number | undefined): void {
    this.pairOf[p] = s === undefined ? undefined : this.clampS(s);
    this.manual.add(p);
  }

  /** Pair with the previous (-1) or next (+1) secondary cue; optionally for every following paired row too. */
  shift(p: number, delta: number, following: boolean): void {
    if (!this.secondary.length) return;
    const current = this.pairOf[p];
    if (current === undefined) { this.set(p, this.nearestSecondary(p)); return; }
    this.set(p, current + delta);
    if (!following) return;
    for (let i = p + 1; i < this.primary.length; i++) {
      const s = this.pairOf[i];
      if (s !== undefined) this.set(i, s + delta);
    }
  }

  setKeep(row: ViewRow, keep: boolean): void {
    const set = row.kind === 'primary' ? this.dropPrimary : this.dropSecondary;
    const index = row.kind === 'primary' ? row.p : row.s;
    if (row.kind === 'pair' || index === undefined) return;
    if (keep) set.delete(index); else set.add(index);
  }

  /** Display rows sorted by time. */
  rows(toleranceMs: number): ViewRow[] {
    const uses = new Map<number, number>();
    for (const s of this.pairOf) if (s !== undefined) uses.set(s, (uses.get(s) ?? 0) + 1);
    const rows: ViewRow[] = this.primary.map((cue, p) => {
      const s = this.pairOf[p];
      if (s === undefined) return { key: `p${p}`, kind: 'primary', p, start: cue.start, status: 'primary-only', keep: !this.dropPrimary.has(p) };
      const deltaMs = Math.abs(cue.start - this.secondary[s].start);
      const status: RowStatus = (uses.get(s) ?? 0) > 1 ? 'shared' : this.manual.has(p) ? 'manual' : deltaMs > toleranceMs ? 'offset' : 'matched';
      return { key: `p${p}`, kind: 'pair', p, s, deltaMs, start: cue.start, status, keep: true };
    });
    this.secondary.forEach((cue, s) => {
      if (!uses.has(s)) rows.push({ key: `s${s}`, kind: 'secondary', s, start: cue.start, status: 'secondary-only', keep: !this.dropSecondary.has(s) });
    });
    // Stable time order: primary rows keep their relative order; orphans slot in by start time.
    return rows
      .map((row, order) => ({ row, order }))
      .sort((a, b) => a.row.start - b.row.start || (a.row.kind === 'secondary' ? 1 : 0) - (b.row.kind === 'secondary' ? 1 : 0) || a.order - b.order)
      .map(x => x.row);
  }

  stats(toleranceMs: number): PairingStats {
    const out: PairingStats = { pairs: 0, primaryOnly: 0, secondaryOnly: 0, manual: this.manual.size };
    for (const row of this.rows(toleranceMs)) {
      if (row.kind === 'pair') out.pairs++;
      else if (row.kind === 'primary') out.primaryOnly++;
      else out.secondaryOnly++;
    }
    return out;
  }

  /** Engine alignment rows for the rows the user kept. */
  alignment(toleranceMs: number): AlignmentRow[] {
    const out: AlignmentRow[] = [];
    for (const row of this.rows(toleranceMs)) {
      if (row.kind === 'pair') out.push({ primary: row.p, secondary: row.s, deltaMs: row.deltaMs });
      else if (row.keep) out.push(row.kind === 'primary' ? { primary: row.p } : { secondary: row.s });
    }
    return out;
  }
}
