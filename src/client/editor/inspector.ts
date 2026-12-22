/** Selected-cue inspector: timing fields with validation and nudges, text, live reading-speed stats, multi-select tools. */
import { DEFAULT_THRESHOLDS } from '../../core';
import { byId, el } from '../lib/dom';
import { formatNumber, ui } from '../lib/i18n';
import type { Ctx } from './context';
import { icon } from './dom';
import { lineStats } from './markup';
import { formatTime, seconds } from './time';

export class Inspector {
  private title = byId('ed-insp-pos');
  private empty = byId('ed-insp-empty');
  private single = byId('ed-insp-single');
  private multi = byId('ed-insp-multi');
  private start = byId<HTMLInputElement>('ed-insp-start');
  private end = byId<HTMLInputElement>('ed-insp-end');
  private text = byId<HTMLTextAreaElement>('ed-insp-text');
  private dur = byId('ed-insp-dur');
  private stats = byId('ed-insp-stats');
  private count = byId('ed-insp-count');
  private shown: { id: string | null; cue: unknown } = { id: null, cue: null };

  constructor(private ctx: Ctx) {
    this.text.addEventListener('input', () => {
      const id = this.ctx.store.active;
      if (id) { this.ctx.editText(id, this.text.value); this.renderStats(this.text.value); }
    });
    this.text.addEventListener('blur', () => this.ctx.store.seal());
    for (const [input, field] of [[this.start, 'start'], [this.end, 'end']] as const) {
      const commit = () => {
        const id = this.ctx.store.active;
        const cue = this.ctx.store.get(id);
        if (!id || !cue) return;
        if (input.value === formatTime(cue[field])) { this.setError(input, null); return; }
        this.setError(input, this.ctx.editTime(id, field, input.value));
      };
      input.addEventListener('change', commit);
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); commit(); }
        if (e.key === 'Escape') {
          const cue = this.ctx.store.activeCue();
          if (cue) { input.value = formatTime(cue[field]); this.setError(input, null); e.preventDefault(); }
        }
      });
      input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
    }
  }

  private setError(input: HTMLInputElement, message: string | null): void {
    const err = byId(`${input.id}-err`);
    if (message) { input.setAttribute('aria-invalid', 'true'); err.textContent = message; err.hidden = false; }
    else { input.removeAttribute('aria-invalid'); err.textContent = ''; err.hidden = true; }
  }

  focusText(): void {
    this.text.focus({ preventScroll: true });
    this.text.scrollIntoView({ block: 'nearest' });
  }

  caret(): number | null { return document.activeElement === this.text ? this.text.selectionStart : null; }

  render(): void {
    const { store } = this.ctx;
    const n = store.cues.length;
    const cue = store.activeCue();
    const many = store.selection.size > 1;
    this.empty.hidden = Boolean(cue) || many;
    this.single.hidden = !cue || many;
    this.multi.hidden = !many;
    if (many) {
      this.title.textContent = ui('selectedCount', { count: store.selection.size });
      this.count.textContent = ui('selectedCount', { count: store.selection.size });
      return;
    }
    if (!cue) {
      this.title.textContent = n ? ui('noSelection') : '';
      this.shown = { id: null, cue: null };
      return;
    }
    this.title.textContent = ui('cueOf', { n: store.activeIndex() + 1, total: n });
    if (this.shown.cue === cue) return;
    const changedCue = this.shown.id !== cue.id;
    this.shown = { id: cue.id, cue };
    const active = document.activeElement;
    if (active !== this.start || changedCue) { this.start.value = formatTime(cue.start); this.setError(this.start, null); }
    if (active !== this.end || changedCue) { this.end.value = formatTime(cue.end); this.setError(this.end, null); }
    if (active !== this.text || changedCue) this.text.value = cue.text;
    this.renderStats(cue.text);
  }

  private renderStats(text: string): void {
    const cue = this.ctx.store.activeCue();
    if (!cue) return;
    const duration = cue.end - cue.start;
    this.dur.textContent = `${seconds(duration, 3)} s`;
    const { lines, maxLine, chars } = lineStats(text);
    const cps = duration > 0 ? chars / (duration / 1000) : 0;
    const th = DEFAULT_THRESHOLDS;
    const stat = (label: string, value: string, bad: boolean, hint: string) => el('div', { className: `ed-stat${bad ? ' ed-stat--warn' : ''}` },
      el('span', { className: 'ed-stat__label', text: label }),
      el('span', { className: 'ed-stat__value' }, bad ? icon('triangle-alert', 14) : null, value),
      bad ? el('span', { className: 'visually-hidden', text: hint }) : null);
    this.stats.replaceChildren(
      stat(ui('statCps'), formatNumber(cps, 1), cps > th.maxCps, ui('statOver', { limit: th.maxCps })),
      stat(ui('statCpl'), formatNumber(maxLine), maxLine > th.maxCpl, ui('statOver', { limit: th.maxCpl })),
      stat(ui('statLines'), formatNumber(lines), lines > th.maxLines, ui('statOver', { limit: th.maxLines })),
      stat(ui('statDuration'), `${seconds(duration)} s`, duration < th.minDurationMs || duration > th.maxDurationMs, ui('statRange', { min: seconds(th.minDurationMs), max: seconds(th.maxDurationMs) })));
  }
}
