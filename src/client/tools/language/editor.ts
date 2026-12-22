/**
 * Side-by-side translation editor: original text (read-only) next to an editable translation per cue.
 * Paginates large files so typing stays fast; Tab moves from one translation field to the next.
 */
import type { TranslationRow } from '../../../core';
import { el } from '../../lib/dom';
import { formatNumber, ui } from '../../lib/i18n';
import { createPager, time } from './common';

const PAGINATE_ABOVE = 500;
const PAGE_SIZE = 100;

export const isTranslated = (value: string | undefined): boolean => Boolean(value && value.trim());

export class TranslationEditor {
  private page = 0;
  private missingOnly = false;
  /** Row indexes shown (snapshot taken when the filter or data changes, not on every keystroke). */
  private visible: number[] = [];
  private readonly fields = new Map<number, HTMLTextAreaElement>();
  private readonly pager = createPager(ui('pagerLabel'), delta => this.goToPage(this.page + delta),
    (page, pages) => ui('pageOf', { page, pages }), ui('pagePrev'), ui('pageNext'));

  constructor(
    private readonly container: HTMLElement,
    private rows: TranslationRow[],
    private values: string[],
    private readonly onChange: (index: number) => void
  ) {}

  setData(rows: TranslationRow[], values: string[]): void {
    this.rows = rows;
    this.values = values;
    this.page = 0;
    this.snapshot();
    this.render();
  }

  setMissingOnly(on: boolean): void {
    this.missingOnly = on;
    this.page = 0;
    this.snapshot();
    this.render();
  }

  /** Re-apply the filter (e.g. after an import). */
  refresh(): void {
    this.snapshot();
    this.render();
  }

  translatedCount(): number {
    let n = 0;
    for (let i = 0; i < this.rows.length; i++) if (isTranslated(this.values[i])) n++;
    return n;
  }

  /** Programmatic update (import, on-device translation). Updates the visible field without re-rendering. */
  setValue(index: number, text: string): void {
    this.values[index] = text;
    const field = this.fields.get(index);
    if (field && field.value !== text) {
      field.value = text;
      this.sizeField(field);
      field.closest('tr')?.toggleAttribute('data-missing', !isTranslated(text));
    }
  }

  /** Focus the next untranslated cue after the focused one (wraps). Returns false when none is left. */
  focusNextMissing(): boolean {
    const total = this.rows.length;
    if (!total) return false;
    const active = document.activeElement as HTMLElement | null;
    const from = active?.dataset?.index !== undefined ? Number(active.dataset.index) : -1;
    let target = -1;
    for (let step = 1; step <= total; step++) {
      const i = (from + step + total) % total;
      if (!isTranslated(this.values[i])) { target = i; break; }
    }
    if (target < 0) return false;
    if (!this.visible.includes(target)) this.snapshot();
    const position = this.visible.indexOf(target);
    if (position < 0) return false;
    const page = this.paginated() ? Math.floor(position / PAGE_SIZE) : 0;
    if (page !== this.page) { this.page = page; this.render(); }
    const field = this.fields.get(target);
    field?.focus();
    field?.scrollIntoView({ block: 'center', behavior: 'auto' });
    return true;
  }

  private paginated(): boolean { return this.visible.length > PAGINATE_ABOVE; }

  private snapshot(): void {
    const all = this.rows.map((_, i) => i);
    this.visible = this.missingOnly ? all.filter(i => !isTranslated(this.values[i])) : all;
  }

  private goToPage(page: number): void {
    this.page = page;
    this.render();
    this.fields.values().next().value?.focus();
  }

  private sizeField(field: HTMLTextAreaElement): void {
    field.rows = Math.min(6, Math.max(2, field.value.split('\n').length));
  }

  render(): void {
    this.fields.clear();
    const pages = this.paginated() ? Math.ceil(this.visible.length / PAGE_SIZE) : 1;
    this.page = Math.max(0, Math.min(this.page, pages - 1));
    const slice = this.paginated() ? this.visible.slice(this.page * PAGE_SIZE, (this.page + 1) * PAGE_SIZE) : this.visible;
    if (!slice.length) {
      this.pager.update(0, 1);
      this.container.replaceChildren(el('p', { className: 'lang-empty-state', text: this.missingOnly ? ui('allTranslated') : ui('noRows') }));
      return;
    }
    const body = el('tbody', {}, ...slice.map(index => {
      const row = this.rows[index];
      const n = index + 1;
      const field = el('textarea', {
        className: 'input lang-translation', dir: 'auto', spellcheck: true, 'aria-label': ui('translationFor', { n }),
        'data-user-content': '', dataset: { index: String(index) }
      });
      field.value = this.values[index] ?? '';
      this.sizeField(field);
      field.addEventListener('input', () => {
        this.values[index] = field.value;
        this.sizeField(field);
        field.closest('tr')?.toggleAttribute('data-missing', !isTranslated(field.value));
        this.onChange(index);
      });
      this.fields.set(index, field);
      const tr = el('tr', {},
        el('td', { className: 'num', text: formatNumber(n) }),
        el('td', { className: 'timecode' }, el('div', { className: 'lang-time' }, el('span', { text: time(row.start) }), el('span', { text: time(row.end) }))),
        el('td', { className: 'text lang-original', dir: 'auto', 'data-user-content': '', text: row.text }),
        el('td', { className: 'lang-translation-cell' }, field));
      if (!isTranslated(this.values[index])) tr.setAttribute('data-missing', '');
      return tr;
    }));
    const table = el('table', { className: 'table lang-table lang-editor' },
      el('caption', { className: 'visually-hidden', text: ui('editorCaption') }),
      el('thead', {}, el('tr', {},
        el('th', { scope: 'col', text: '#' }),
        el('th', { scope: 'col', text: ui('colTime') }),
        el('th', { scope: 'col', text: ui('colOriginal') }),
        el('th', { scope: 'col', text: ui('colTranslation') }))),
      body);
    this.pager.update(this.page, pages);
    this.container.replaceChildren(el('div', { className: 'table-wrap lang-editor-wrap', role: 'region', 'aria-label': ui('editorCaption') }, table), this.pager.root);
  }
}
