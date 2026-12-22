/**
 * Snapshot undo history (pure). Snapshots share unchanged cue objects, so 200 steps of a 5,000-cue file cost
 * pointer arrays rather than copies. Consecutive commits with the same coalesce key inside `window` ms merge
 * into one step (typing in one field becomes one undo step).
 */
export interface HistoryOptions { limit?: number; window?: number; now?: () => number }

interface Entry<T> { state: T; label: string }

export class History<T> {
  private past: Entry<T>[] = [];
  private future: Entry<T>[] = [];
  private present: Entry<T>;
  private lastKey: string | null = null;
  private lastTime = 0;
  private readonly limit: number;
  private readonly window: number;
  private readonly now: () => number;

  constructor(initial: T, options: HistoryOptions = {}) {
    this.present = { state: initial, label: '' };
    this.limit = options.limit ?? 200;
    this.window = options.window ?? 1500;
    this.now = options.now ?? (() => Date.now());
  }

  get state(): T { return this.present.state; }
  get canUndo(): boolean { return this.past.length > 0; }
  get canRedo(): boolean { return this.future.length > 0; }
  get undoLabel(): string | null { return this.past.length ? this.present.label : null; }
  get redoLabel(): string | null { return this.future.length ? this.future[this.future.length - 1].label : null; }
  get size(): number { return this.past.length; }

  /** Record a new state produced by the action `label`. */
  push(state: T, label: string, coalesceKey?: string): void {
    const time = this.now();
    if (coalesceKey && coalesceKey === this.lastKey && time - this.lastTime <= this.window && this.past.length) {
      this.present = { state, label };
    } else {
      this.past.push(this.present);
      if (this.past.length > this.limit) this.past.splice(0, this.past.length - this.limit);
      this.present = { state, label };
    }
    this.future = [];
    this.lastKey = coalesceKey ?? null;
    this.lastTime = time;
  }

  /** Replace the present state without creating a step (e.g. selection changes). */
  replace(state: T): void { this.present = { ...this.present, state }; }

  /** Stop coalescing with the previous commit (e.g. the field lost focus). */
  seal(): void { this.lastKey = null; }

  /** Returns { state, label } of the undone action, or null. */
  undo(): { state: T; label: string } | null {
    const prev = this.past.pop();
    if (!prev) return null;
    const label = this.present.label;
    this.future.push(this.present);
    this.present = prev;
    this.lastKey = null;
    return { state: prev.state, label };
  }

  redo(): { state: T; label: string } | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(this.present);
    this.present = next;
    this.lastKey = null;
    return { state: next.state, label: next.label };
  }

  reset(state: T): void {
    this.past = []; this.future = [];
    this.present = { state, label: '' };
    this.lastKey = null;
  }
}
