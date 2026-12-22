/**
 * Virtualized cue list. Desktop renders an editable <table>; below 48rem it renders cards (tap to select,
 * edit in the selected-cue panel). Rows have a fixed height, so only rows in view (+ overscan) exist in the
 * DOM and 5,000+ cue files stay smooth. Focused fields are never overwritten while the user types.
 */
import type { Cue } from '../../core';
import { byId, el } from '../lib/dom';
import { ui } from '../lib/i18n';
import type { Ctx } from './context';
import { frameTask, icon } from './dom';
import { plainText } from './markup';
import { badgesFor } from './quality';
import { matchRanges } from './search';
import { formatTime, seconds } from './time';

const OVERSCAN = 8;

interface RowRefs {
  root: HTMLElement;
  check: HTMLInputElement;
  num: HTMLElement;
  start?: HTMLInputElement;
  end?: HTMLInputElement;
  startErr?: HTMLElement;
  endErr?: HTMLElement;
  dur: HTMLElement;
  text?: HTMLTextAreaElement;
  mirror?: HTMLElement;
  preview?: HTMLElement;
  status: HTMLElement;
  actions: HTMLButtonElement[];
  key: string;
}

export class CueList {
  private wrap = byId('ed-list');
  private table = byId<HTMLTableElement>('ed-table');
  private tbody = byId('ed-tbody');
  private cards = byId('ed-cards');
  private selectAll = byId<HTMLInputElement>('ed-select-all');
  private mq = matchMedia('(max-width: 47.99rem)');
  private rows = new Map<string, RowRefs>();
  private rowH = 72;
  private headH = 36;
  private topSpacer: HTMLTableRowElement;
  private bottomSpacer: HTMLTableRowElement;
  private playing = new Set<string>();
  readonly schedule: () => void;

  constructor(private ctx: Ctx) {
    this.schedule = frameTask(() => this.render());
    const spacer = () => {
      const tr = el('tr', { className: 'ed-spacer', 'aria-hidden': 'true' }, el('td', { colSpan: 8 }));
      return tr;
    };
    this.topSpacer = spacer();
    this.bottomSpacer = spacer();
    this.wrap.addEventListener('scroll', this.schedule, { passive: true });
    new ResizeObserver(() => { this.measure(); this.schedule(); }).observe(this.wrap);
    this.mq.addEventListener('change', () => { this.clear(); this.measure(); this.schedule(); });
    this.measure();
    this.bindEvents();
  }

  get mode(): 'table' | 'cards' { return this.mq.matches ? 'cards' : 'table'; }

  private measure(): void {
    const probe = el('div', { className: this.mode === 'cards' ? 'ed-probe ed-probe--card' : 'ed-probe' });
    this.wrap.append(probe);
    this.rowH = probe.offsetHeight || this.rowH;
    probe.remove();
    this.headH = this.mode === 'table' ? (this.table.tHead?.offsetHeight ?? 36) : 0;
  }

  private clear(): void {
    this.rows.clear();
    this.tbody.replaceChildren();
    this.cards.replaceChildren();
  }

  /** Cues currently under the playhead (highlighted rows). */
  setPlaying(ids: Set<string>): void {
    if (ids.size === this.playing.size && [...ids].every(id => this.playing.has(id))) return;
    this.playing = ids;
    for (const [id, row] of this.rows) row.root.toggleAttribute('data-playing', ids.has(id));
  }

  /* ---------- events (delegated) ---------- */
  private rowId(target: EventTarget | null): string | null {
    return target instanceof Element ? target.closest<HTMLElement>('[data-row]')?.dataset.row ?? null : null;
  }

  private bindEvents(): void {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const id = this.rowId(target);
      if (!id) return;
      if (target instanceof HTMLInputElement && target.type === 'checkbox') {
        // Click (and Space) on the checkbox: toggle, or extend the range with Shift.
        this.ctx.select(id, { mode: e.shiftKey ? 'range' : 'toggle', focus: 'none', reveal: false, seek: false });
        return;
      }
      if (target.closest('input, textarea, [data-act], label')) return;
      const mode = e.shiftKey ? 'range' : e.ctrlKey || e.metaKey ? 'toggle' : 'replace';
      // Tapping an already selected card jumps to the editing panel.
      if (this.mode === 'cards' && mode === 'replace' && this.ctx.store.active === id && this.ctx.store.selection.size <= 1) {
        this.ctx.select(id, { focus: 'text' });
        return;
      }
      this.ctx.select(id, { mode, focus: 'none', reveal: false });
    };
    this.tbody.addEventListener('click', onClick);
    this.cards.addEventListener('click', onClick);
    // Shift+click extends the selection; stop the browser from also selecting text across cells.
    const noTextSelect = (e: MouseEvent) => {
      if (e.shiftKey && !(e.target as Element).closest('input, textarea')) e.preventDefault();
    };
    this.tbody.addEventListener('mousedown', noTextSelect);
    this.cards.addEventListener('mousedown', noTextSelect);

    this.selectAll.addEventListener('change', () => {
      if (this.selectAll.checked) this.ctx.store.selectAll(); else this.ctx.store.select([], this.ctx.store.active);
    });

    // Focusing a field selects its cue (keeps a multi-selection that already contains it).
    this.tbody.addEventListener('focusin', e => {
      const id = this.rowId(e.target);
      if (!id || !(e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLInputElement && e.target.type === 'text'))) return;
      const { store } = this.ctx;
      if (store.selection.has(id)) { if (store.active !== id) store.select([...store.selection], id); }
      else this.ctx.select(id, { focus: 'none', reveal: false });
    });
    this.tbody.addEventListener('focusout', e => {
      if (e.target instanceof HTMLTextAreaElement) this.ctx.store.seal();
    });

    this.tbody.addEventListener('input', e => {
      const target = e.target as HTMLElement;
      const id = this.rowId(target);
      if (!id) return;
      if (target instanceof HTMLTextAreaElement) {
        this.ctx.editText(id, target.value);
        const row = this.rows.get(id);
        if (row?.mirror) this.paintMirror(row, target.value);
      } else if (target instanceof HTMLInputElement && target.dataset.field) {
        // Validate as the user types, apply on Enter/blur.
        target.removeAttribute('aria-invalid');
      }
    });
    this.tbody.addEventListener('scroll', e => {
      const t = e.target;
      if (t instanceof HTMLTextAreaElement) { const mirror = t.previousElementSibling as HTMLElement | null; if (mirror) mirror.scrollTop = t.scrollTop; }
    }, true);
    const commitTime = (input: HTMLInputElement) => {
      const id = this.rowId(input);
      const field = input.dataset.field as 'start' | 'end' | undefined;
      if (!id || !field) return;
      const cue = this.ctx.store.get(id);
      if (!cue || input.value === formatTime(cue[field])) { this.setError(input, null); return; }
      this.setError(input, this.ctx.editTime(id, field, input.value));
    };
    this.tbody.addEventListener('change', e => { const t = e.target; if (t instanceof HTMLInputElement && t.dataset.field) commitTime(t); });
    this.tbody.addEventListener('keydown', e => {
      const t = e.target;
      if (!(t instanceof HTMLInputElement) || !t.dataset.field) return;
      if (e.key === 'Enter') { e.preventDefault(); commitTime(t); }
      if (e.key === 'Escape') {
        const cue = this.ctx.store.get(this.rowId(t));
        if (cue) { t.value = formatTime(cue[t.dataset.field as 'start' | 'end']); this.setError(t, null); e.preventDefault(); }
      }
    });
  }

  private setError(input: HTMLInputElement, message: string | null): void {
    const err = input.nextElementSibling as HTMLElement | null;
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      input.title = message;
      if (err) err.textContent = message;
      this.ctx.status('error', message);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('title');
      if (err) err.textContent = '';
    }
  }

  /* ---------- rendering ---------- */
  render(): void {
    const { store } = this.ctx;
    const cues = store.cues;
    const n = cues.length;
    const cards = this.mode === 'cards';
    this.table.hidden = cards;
    this.cards.hidden = !cards;
    byId('ed-list-empty').hidden = n > 0;
    this.wrap.hidden = n === 0;
    this.table.setAttribute('aria-rowcount', String(n + 1));
    this.selectAll.checked = n > 0 && store.selection.size === n;
    this.selectAll.indeterminate = store.selection.size > 0 && store.selection.size < n;
    if (!n) { this.clear(); return; }

    const top = Math.max(0, this.wrap.scrollTop - this.headH);
    const height = this.wrap.clientHeight || 480;
    const first = Math.max(0, Math.floor(top / this.rowH) - OVERSCAN);
    const last = Math.min(n - 1, Math.ceil((top + height) / this.rowH) + OVERSCAN);

    const wanted: HTMLElement[] = [];
    const keep = new Set<string>();
    for (let i = first; i <= last; i++) {
      const cue = cues[i];
      keep.add(cue.id);
      let row = this.rows.get(cue.id);
      if (!row) { row = cards ? this.buildCard(cue.id) : this.buildRow(cue.id); this.rows.set(cue.id, row); }
      this.updateRow(row, cue, i);
      wanted.push(row.root);
    }
    for (const [id, row] of this.rows) if (!keep.has(id)) { row.root.remove(); this.rows.delete(id); }

    if (cards) {
      this.cards.style.paddingTop = `${first * this.rowH}px`;
      this.cards.style.paddingBottom = `${(n - 1 - last) * this.rowH}px`;
      reconcile(this.cards, wanted);
    } else {
      (this.topSpacer.firstChild as HTMLElement).style.height = `${first * this.rowH}px`;
      (this.bottomSpacer.firstChild as HTMLElement).style.height = `${(n - 1 - last) * this.rowH}px`;
      reconcile(this.tbody, [this.topSpacer, ...wanted, this.bottomSpacer]);
    }
  }

  private rowKey(cue: Cue, index: number): string {
    const { store } = this.ctx;
    return [index, store.selection.has(cue.id) ? 1 : 0, store.active === cue.id ? 1 : 0, store.quality.version, store.search.query, store.search.caseSensitive ? 1 : 0,
      store.overlaps.has(cue.id) ? 1 : 0, store.search.matches[store.search.current]?.id === cue.id ? store.search.current : -1].join('|');
  }

  private updateRow(row: RowRefs, cue: Cue, index: number): void {
    const key = this.rowKey(cue, index);
    const cueChanged = (row as RowRefs & { cue?: Cue }).cue !== cue;
    if (!cueChanged && key === row.key) return;
    (row as RowRefs & { cue?: Cue }).cue = cue;
    row.key = key;
    const { store } = this.ctx;
    const n = index + 1;
    const selected = store.selection.has(cue.id);
    row.root.dataset.row = cue.id;
    row.root.setAttribute('aria-rowindex', String(index + 2));
    row.root.toggleAttribute('data-selected', selected);
    row.root.toggleAttribute('data-active', store.active === cue.id);
    row.root.toggleAttribute('data-playing', this.playing.has(cue.id));
    row.root.toggleAttribute('data-match', store.search.ids.has(cue.id));
    row.check.checked = selected;
    row.check.setAttribute('aria-label', ui('selectCue', { n }));
    row.num.textContent = String(n);
    row.dur.textContent = seconds(cue.end - cue.start, 3);
    const active = document.activeElement;
    if (row.start && row.start !== active) { row.start.value = formatTime(cue.start); row.start.removeAttribute('aria-invalid'); if (row.startErr) row.startErr.textContent = ''; }
    if (row.end && row.end !== active) { row.end.value = formatTime(cue.end); row.end.removeAttribute('aria-invalid'); if (row.endErr) row.endErr.textContent = ''; }
    row.start?.setAttribute('aria-label', ui('startOf', { n }));
    row.end?.setAttribute('aria-label', ui('endOf', { n }));
    if (row.text) {
      if (row.text !== active && row.text.value !== cue.text) row.text.value = cue.text;
      row.text.setAttribute('aria-label', ui('textOf', { n }));
      this.paintMirror(row, cue.text);
    }
    if (row.preview) {
      const time = row.root.querySelector('.ed-card__time')!;
      time.textContent = `${formatTime(cue.start)} → ${formatTime(cue.end)} · ${seconds(cue.end - cue.start)} s`;
      row.preview.replaceChildren(...highlighted(plainText(cue.text) || ui('emptyText'), store.search.query, store.search.caseSensitive));
      row.preview.classList.toggle('ed-card__text--empty', !cue.text.trim());
    }
    row.status.replaceChildren(...badgesFor(store, cue.id, this.mode === 'cards' ? 3 : 2));
    const labels = ['actPlayFrom', 'actInsertAfter', 'actDuplicate', 'actDelete'];
    row.actions.forEach((b, i) => { b.setAttribute('aria-label', ui(`${labels[i]}N`, { n })); b.title = b.getAttribute('aria-label')!; });
  }

  private paintMirror(row: RowRefs, text: string): void {
    if (!row.mirror) return;
    const { query, caseSensitive } = this.ctx.store.search;
    if (!query || !matchRanges(text, query, caseSensitive).length) { if (row.mirror.firstChild) row.mirror.replaceChildren(); return; }
    // Trailing newline keeps the mirror's height in step with the textarea.
    row.mirror.replaceChildren(...highlighted(text, query, caseSensitive), '\n');
    if (row.text) row.mirror.scrollTop = row.text.scrollTop;
  }

  private actionButtons(id: string): HTMLButtonElement[] {
    const make = (act: string, name: string, extra = '') => el('button', { type: 'button', className: `icon-btn ed-row-btn${extra}`, dataset: { act, id } }, icon(name, 16));
    return [make('play-from', 'play'), make('insert-after', 'plus'), make('duplicate', 'copy'), make('delete', 'trash-2', ' ed-row-btn--danger')];
  }

  private buildRow(id: string): RowRefs {
    const check = el('input', { type: 'checkbox', className: 'ed-check' });
    const timeInput = (field: 'start' | 'end') => {
      const errId = `ed-err-${field}-${id}`;
      const input = el('input', { type: 'text', className: 'input input--time ed-time', inputMode: 'decimal', autocomplete: 'off', spellcheck: false, dataset: { field }, 'aria-describedby': errId });
      const err = el('span', { className: 'visually-hidden', id: errId });
      return { input, err };
    };
    const s = timeInput('start'), e = timeInput('end');
    const mirror = el('div', { className: 'ed-mirror', 'aria-hidden': 'true' });
    const text = el('textarea', { className: 'input ed-text', rows: 2, dir: 'auto', spellcheck: true, 'data-user-content': '' });
    const num = el('td', { className: 'ed-c-num' });
    const dur = el('td', { className: 'ed-c-dur' });
    const status = el('div', { className: 'ed-badges' });
    const actions = this.actionButtons(id);
    const root = el('tr', { className: 'ed-row' },
      el('td', { className: 'ed-c-sel' }, check),
      num,
      el('td', { className: 'ed-c-time' }, s.input, s.err),
      el('td', { className: 'ed-c-time' }, e.input, e.err),
      dur,
      el('td', { className: 'ed-c-text' }, el('div', { className: 'ed-textcell' }, mirror, text)),
      el('td', { className: 'ed-c-status' }, status),
      el('td', { className: 'ed-c-act' }, el('div', { className: 'ed-row-actions' }, ...actions)));
    return { root, check, num, start: s.input, end: e.input, startErr: s.err, endErr: e.err, dur, text, mirror, status, actions, key: '' };
  }

  private buildCard(_id: string): RowRefs {
    const check = el('input', { type: 'checkbox', className: 'ed-check' });
    const num = el('span', { className: 'ed-card__num' });
    const preview = el('span', { className: 'ed-card__text', dir: 'auto', 'data-user-content': '' });
    const status = el('span', { className: 'ed-badges' });
    const dur = el('span', { hidden: true });
    const actions: HTMLButtonElement[] = [];
    const root = el('li', { className: 'ed-card' },
      check,
      el('div', { className: 'ed-card__body' },
        el('span', { className: 'ed-card__head' }, num, el('span', { className: 'ed-card__time timecode' })),
        preview,
        status),
      dur);
    return { root, check, num, dur, preview, status, actions, key: '' };
  }

  /** Scroll the list so the cue row is visible; optionally focus its main control. */
  reveal(id: string, focus = false): void {
    const index = this.ctx.store.indexOf(id);
    if (index < 0) return;
    const top = index * this.rowH + this.headH;
    const view = this.wrap.clientHeight;
    if (top - this.headH < this.wrap.scrollTop || top + this.rowH > this.wrap.scrollTop + view) {
      this.wrap.scrollTop = Math.max(0, top - this.headH - (view - this.headH - this.rowH) / 2);
    }
    this.render();
    if (focus) {
      const row = this.rows.get(id);
      (row?.text ?? row?.check)?.focus({ preventScroll: true });
    }
  }

  /** Focus the inline text field (desktop) — returns false when not available (cards mode). */
  focusText(id: string): boolean {
    if (this.mode === 'cards') return false;
    this.reveal(id);
    const row = this.rows.get(id);
    if (!row?.text) return false;
    row.text.focus({ preventScroll: true });
    return true;
  }

  caretFor(id: string): number | null {
    const row = this.rows.get(id);
    if (row?.text && row.text === document.activeElement) return row.text.selectionStart;
    return null;
  }

  /** Select the text of a search match inside the inline editor when visible. */
  selectRange(id: string, from: number, to: number): void {
    const row = this.rows.get(id);
    if (!row?.text) return;
    row.text.setSelectionRange(from, to);
  }
}

/** Text with <mark> around matches (DOM nodes only). */
function highlighted(text: string, query: string, caseSensitive: boolean): Node[] {
  const ranges = query ? matchRanges(text, query, caseSensitive) : [];
  if (!ranges.length) return [document.createTextNode(text)];
  const out: Node[] = [];
  let pos = 0;
  for (const [a, b] of ranges) {
    if (a > pos) out.push(document.createTextNode(text.slice(pos, a)));
    out.push(el('mark', { className: 'ed-mark', text: text.slice(a, b) }));
    pos = b;
  }
  if (pos < text.length) out.push(document.createTextNode(text.slice(pos)));
  return out;
}

/** Make parent's children equal `desired` while moving as few nodes as possible (keeps focus inside stable rows). */
function reconcile(parent: HTMLElement, desired: HTMLElement[]): void {
  const want = new Set<Node>(desired);
  for (const child of Array.from(parent.childNodes)) if (!want.has(child)) child.remove();
  let cursor: ChildNode | null = parent.firstChild;
  for (const node of desired) {
    if (node === cursor) { cursor = cursor.nextSibling; continue; }
    parent.insertBefore(node, cursor);
  }
}
