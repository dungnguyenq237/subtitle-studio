/** Search with highlight, next/previous match, and find & replace (one / all, optional case sensitivity). */
import { byId } from '../lib/dom';
import { formatNumber, ui } from '../lib/i18n';
import type { Ctx } from './context';
import { announce } from './dom';
import { findMatches, replaceAll, replaceMatch } from './search';

export class FindBar {
  readonly input = byId<HTMLInputElement>('ed-search');
  private caseBox = byId<HTMLInputElement>('ed-case');
  private replaceInput = byId<HTMLInputElement>('ed-replace');
  private replaceRow = byId('ed-replace-row');
  private toggle = byId<HTMLButtonElement>('ed-replace-toggle');
  private count = byId('ed-find-count');
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private ctx: Ctx, private onMatch: (id: string, from: number, to: number) => void) {
    this.input.addEventListener('input', () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.refresh(true), 120); });
    this.caseBox.addEventListener('change', () => this.refresh(true));
    this.input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); this.step(e.shiftKey ? -1 : 1); }
      if (e.key === 'Escape' && this.input.value) { e.preventDefault(); e.stopPropagation(); this.input.value = ''; this.refresh(false); }
    });
    this.replaceInput.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.replaceOne(); } });
    this.toggle.addEventListener('click', () => {
      const open = this.replaceRow.hidden;
      this.replaceRow.hidden = !open;
      this.toggle.setAttribute('aria-expanded', String(open));
      if (open) this.replaceInput.focus();
    });
  }

  focus(): void { this.input.focus(); this.input.select(); }

  /** Recompute matches (after typing or after cue edits). */
  refresh(jump = false): void {
    const { store } = this.ctx;
    const query = this.input.value;
    const caseSensitive = this.caseBox.checked;
    const matches = findMatches(store.cues, query, caseSensitive);
    let current = -1;
    if (matches.length) {
      // Keep position near the active cue.
      const activeIdx = Math.max(0, store.activeIndex());
      current = matches.findIndex(m => m.index >= activeIdx);
      if (current === -1) current = 0;
    }
    store.setSearch({ query, caseSensitive, matches, current });
    this.renderCount();
    if (jump && current >= 0) this.go(current);
    else if (jump && query) announce(ui('findNone'));
  }

  private renderCount(): void {
    const { matches, current, query } = this.ctx.store.search;
    this.count.textContent = !query ? '' : matches.length ? ui('findCount', { current: formatNumber(current + 1), total: formatNumber(matches.length) }) : ui('findNone');
  }

  private go(i: number): void {
    const { store } = this.ctx;
    const m = store.search.matches[i];
    if (!m) return;
    store.setSearch({ current: i });
    this.renderCount();
    this.ctx.select(m.id, { focus: 'none' });
    this.onMatch(m.id, m.from, m.to);
  }

  step(dir: 1 | -1): void {
    const { matches, current } = this.ctx.store.search;
    if (!this.ctx.store.search.query) { this.focus(); return; }
    if (!matches.length) { announce(ui('findNone')); return; }
    this.go((current + dir + matches.length) % matches.length);
    announce(this.count.textContent ?? '');
  }

  replaceOne(): void {
    const { store } = this.ctx;
    const { matches, current, query, caseSensitive } = store.search;
    const m = matches[current];
    if (!m) { announce(ui('findNone')); return; }
    const next = replaceMatch(store.cues, m, this.replaceInput.value, query, caseSensitive);
    if (!next) { this.refresh(false); return; }
    store.commit(ui('actReplace'), next, { select: [m.id] });
    this.refresh(false);
    const after = store.search.matches.findIndex(x => x.index > m.index || (x.index === m.index && x.from >= m.from + this.replaceInput.value.length));
    if (after >= 0) this.go(after);
    announce(ui('replacedOne'));
  }

  replaceAll(): void {
    const { store } = this.ctx;
    const { query, caseSensitive } = store.search;
    if (!query) { this.focus(); return; }
    const r = replaceAll(store.cues, query, this.replaceInput.value, caseSensitive);
    if (!r.count) { announce(ui('findNone')); return; }
    store.commit(ui('actReplaceAll'), r.cues);
    this.refresh(false);
    const message = ui('replacedAll', { count: formatNumber(r.count) });
    this.ctx.status('success', message);
    announce(`${message} ${ui('undoHint')}`);
  }
}
