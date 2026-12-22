/**
 * Timeline: DOM cue blocks (only those near the visible window are rendered), time ruler, playhead,
 * pointer dragging (mouse, touch, pen with pointer capture), zoom and snapping.
 * Accessibility: the track is a multi-select listbox; each block is an option with roving tabindex.
 * ↑/↓ move between cues, ←/→ nudge timing. The cue table and inspector are the full accessible alternative.
 */
import type { Cue } from '../../core';
import { byId, prefersReducedMotion } from '../lib/dom';
import { getPref, setPref } from '../lib/storage';
import { ui } from '../lib/i18n';
import type { Ctx } from './context';
import { frameTask } from './dom';
import { plainText } from './markup';
import { computeLanes, indexesInRange } from './ops';
import { formatClock, formatTime } from './time';
import { applyDrag, clampScale, hitZone, msToPx, pxToMs, snapCandidates, tickStep, zoomScroll, type DragMode } from './timeline-math';

interface BlockView { el: HTMLElement; text: HTMLElement; cue: Cue | null; index: number; lane: number; scale: number; selected: boolean; overlap: boolean; tab: boolean }

interface DragState {
  id: string; mode: DragMode; pointerId: number; startX: number; startScroll: number;
  orig: { start: number; end: number }; ids: Set<string>; moved: boolean;
  origins: Map<string, { start: number; end: number }>;
  points: number[]; result: { start: number; end: number } | null; el: HTMLElement;
}

const PAD_PX = 48;

export class Timeline {
  private scroller = byId('ed-tl-scroll');
  private content = byId('ed-tl-content');
  private ruler = byId('ed-tl-ruler');
  private track = byId('ed-tl-track');
  private playhead = byId('ed-tl-playhead');
  private guide = byId('ed-tl-guide');
  private tip = byId('ed-tl-tip');
  private canvas = byId<HTMLCanvasElement>('ed-wave');
  private blocks = new Map<string, BlockView>();
  private scale: number;
  private lanes: Uint8Array = new Uint8Array(0);
  private laneVersion = -1;
  private rulerKey = '';
  private drag: DragState | null = null;
  private time = 0;
  private lastUserScroll = 0;
  private peaks: { data: Float32Array; perSecond: number } | null = null;
  readonly schedule: () => void;

  constructor(private ctx: Ctx) {
    this.scale = Number(getPref('editor.zoom', 60)) || 60;
    this.schedule = frameTask(() => this.render());
    this.scroller.addEventListener('scroll', () => { this.lastUserScroll = performance.now(); this.schedule(); }, { passive: true });
    new ResizeObserver(() => this.schedule()).observe(this.scroller);
    this.scroller.addEventListener('wheel', e => this.onWheel(e), { passive: false });
    this.track.addEventListener('pointerdown', e => this.onPointerDown(e));
    this.track.addEventListener('pointermove', e => this.onPointerMove(e));
    this.track.addEventListener('pointerup', e => this.onPointerUp(e));
    this.track.addEventListener('pointercancel', () => this.cancelDrag());
    this.track.addEventListener('lostpointercapture', () => { if (this.drag) this.onPointerUp(null); });
    this.track.addEventListener('keydown', e => this.onKeyDown(e));
    this.track.addEventListener('click', e => this.onClick(e));
    this.ruler.addEventListener('click', e => this.seekAt(e.clientX));
    // Clicking empty track space seeks too (blocks stop handling before this).
    this.content.addEventListener('click', e => { if (e.target === this.content) this.seekAt(e.clientX); });
  }

  /* ---------- geometry ---------- */
  private duration(): number {
    const { cues } = this.ctx.store;
    let lastEnd = 0;
    for (let i = Math.max(0, cues.length - 50); i < cues.length; i++) lastEnd = Math.max(lastEnd, cues[i].end);
    const media = this.ctx.player.hasMedia ? this.ctx.player.duration() : 0;
    return Math.max(media, lastEnd + 10_000, 60_000);
  }

  private xToMs(clientX: number): number {
    const rect = this.scroller.getBoundingClientRect();
    return Math.max(0, Math.round(pxToMs(clientX - rect.left + this.scroller.scrollLeft, this.scale)));
  }

  private seekAt(clientX: number): void { this.ctx.player.seek(this.xToMs(clientX)); }

  setZoom(scale: number, anchorPx?: number): void {
    const next = clampScale(scale, this.duration());
    if (next === this.scale) return;
    const width = this.scroller.clientWidth;
    const anchor = anchorPx ?? Math.min(Math.max(msToPx(this.time, this.scale) - this.scroller.scrollLeft, 0), width);
    const left = zoomScroll(this.scroller.scrollLeft, anchor, this.scale, next);
    this.scale = next;
    setPref('editor.zoom', Math.round(next * 100) / 100);
    this.render();
    this.scroller.scrollLeft = left;
    this.render();
  }
  zoomIn(): void { this.setZoom(this.scale * 1.5); }
  zoomOut(): void { this.setZoom(this.scale / 1.5); }
  zoomFit(): void { this.setZoom((this.scroller.clientWidth - PAD_PX) / (this.duration() / 1000), 0); this.scroller.scrollLeft = 0; }

  private onWheel(e: WheelEvent): void {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const rect = this.scroller.getBoundingClientRect();
    this.setZoom(this.scale * Math.pow(1.0015, -e.deltaY), e.clientX - rect.left);
  }

  /* ---------- rendering ---------- */
  render(): void {
    const { store } = this.ctx;
    const cues = store.cues;
    const duration = this.duration();
    this.scale = clampScale(this.scale, duration);
    const width = msToPx(duration, this.scale) + PAD_PX;
    this.content.style.width = `${Math.round(width)}px`;

    if (this.laneVersion !== store.version) {
      const lanes = computeLanes(cues);
      this.lanes = lanes.lanes;
      this.track.style.setProperty('--lanes', String(Math.max(1, lanes.count)));
      this.laneVersion = store.version;
    }

    const viewW = this.scroller.clientWidth || 800;
    const left = this.scroller.scrollLeft;
    const from = pxToMs(left - viewW * 0.5, this.scale);
    const to = pxToMs(left + viewW * 1.5, this.scale);
    const wanted = indexesInRange(cues, from, to, store.maxDur);
    if (wanted.length > 2500) wanted.length = 2500;
    const activeIdx = store.activeIndex();
    if (activeIdx >= 0 && !wanted.includes(activeIdx)) wanted.push(activeIdx);

    const keep = new Set<string>();
    const tabId = activeIdx >= 0 ? cues[activeIdx].id : wanted.length ? cues[wanted[0]].id : null;
    for (const i of wanted) {
      const cue = cues[i];
      keep.add(cue.id);
      let view = this.blocks.get(cue.id);
      if (!view) { view = this.createBlock(cue.id); this.blocks.set(cue.id, view); this.track.append(view.el); }
      if (this.drag && this.drag.ids.has(cue.id) && this.drag.moved) continue; // being dragged: leave preview
      this.updateBlock(view, cue, i, cues.length, store.selection.has(cue.id), store.overlaps.has(cue.id), cue.id === tabId);
    }
    for (const [id, view] of this.blocks) if (!keep.has(id) && view.el !== document.activeElement) { view.el.remove(); this.blocks.delete(id); }

    this.renderRuler(left, viewW);
    this.positionPlayhead();
    this.drawWave();
  }

  private createBlock(id: string): BlockView {
    const el = document.createElement('div');
    el.className = 'ed-blk';
    el.setAttribute('role', 'option');
    el.dataset.id = id;
    el.tabIndex = -1;
    const hs = document.createElement('span'); hs.className = 'ed-blk__h ed-blk__h--s'; hs.setAttribute('aria-hidden', 'true');
    const he = document.createElement('span'); he.className = 'ed-blk__h ed-blk__h--e'; he.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span'); text.className = 'ed-blk__text'; text.setAttribute('aria-hidden', 'true');
    el.append(hs, text, he);
    return { el, text, cue: null, index: -1, lane: -1, scale: -1, selected: false, overlap: false, tab: false };
  }

  private updateBlock(v: BlockView, cue: Cue, index: number, total: number, selected: boolean, overlap: boolean, tab: boolean): void {
    const lane = this.lanes[index] ?? 0;
    if (v.cue !== cue || v.scale !== this.scale) {
      v.el.style.left = `${msToPx(cue.start, this.scale)}px`;
      v.el.style.width = `${Math.max(2, msToPx(cue.end - cue.start, this.scale))}px`;
    }
    if (v.cue !== cue || v.index !== index) {
      const plain = plainText(cue.text).replace(/\s*\n\s*/g, ' / ');
      v.text.textContent = plain;
      v.el.setAttribute('aria-label', ui('blockLabel', { n: index + 1, start: formatTime(cue.start), end: formatTime(cue.end), text: plain.slice(0, 120) || ui('emptyText') }));
      v.el.setAttribute('aria-posinset', String(index + 1));
      v.el.setAttribute('aria-setsize', String(total));
      v.el.id = `ed-blk-${index + 1}`;
    }
    if (v.lane !== lane) v.el.style.setProperty('--lane', String(lane));
    if (v.selected !== selected) v.el.setAttribute('aria-selected', String(selected));
    if (v.overlap !== overlap) v.el.classList.toggle('ed-blk--overlap', overlap);
    if (v.tab !== tab) v.el.tabIndex = tab ? 0 : -1;
    v.el.classList.toggle('ed-blk--active', this.ctx.store.active === cue.id);
    Object.assign(v, { cue, index, lane, scale: this.scale, selected, overlap, tab });
  }

  private renderRuler(left: number, viewW: number): void {
    const { major, minor } = tickStep(this.scale);
    const from = Math.max(0, Math.floor(pxToMs(left - viewW * 0.25, this.scale) / major) * major);
    const to = pxToMs(left + viewW * 1.25, this.scale);
    const key = `${this.scale}|${from}|${Math.ceil(to / major)}`;
    if (key === this.rulerKey) return;
    this.rulerKey = key;
    const nodes: HTMLElement[] = [];
    for (let t = from; t <= to; t += minor) {
      const tick = document.createElement('span');
      const isMajor = t % major === 0;
      tick.className = isMajor ? 'ed-tick ed-tick--major' : 'ed-tick';
      tick.style.left = `${msToPx(t, this.scale)}px`;
      if (isMajor) tick.textContent = formatClock(t, major < 1000);
      nodes.push(tick);
    }
    this.ruler.replaceChildren(...nodes);
  }

  /** Called on every playback tick. */
  setTime(time: number): void {
    this.time = time;
    this.positionPlayhead();
    if (!this.ctx.player.playing || this.drag) return;
    // Follow the playhead while playing (page by page), unless the user just scrolled the timeline.
    if (performance.now() - this.lastUserScroll < 1500) return;
    const x = msToPx(time, this.scale);
    const left = this.scroller.scrollLeft, w = this.scroller.clientWidth;
    if (x < left || x > left + w * 0.92) { this.scroller.scrollLeft = Math.max(0, x - w * 0.08); this.lastUserScroll = 0; }
  }

  private positionPlayhead(): void {
    this.playhead.style.transform = `translateX(${msToPx(this.time, this.scale)}px)`;
  }

  /** Scroll so the cue is visible; optionally focus its block. */
  reveal(id: string, focus = false): void {
    const cue = this.ctx.store.get(id);
    if (!cue) return;
    const x0 = msToPx(cue.start, this.scale), x1 = msToPx(cue.end, this.scale);
    const left = this.scroller.scrollLeft, w = this.scroller.clientWidth;
    if (x0 < left || x1 > left + w) {
      const target = Math.max(0, x0 - Math.max(24, (w - (x1 - x0)) / 3));
      this.scroller.scrollTo({ left: target, behavior: prefersReducedMotion() || focus ? 'auto' : 'smooth' });
    }
    this.render();
    if (focus) this.blocks.get(id)?.el.focus({ preventScroll: true });
  }

  /* ---------- waveform ---------- */
  setPeaks(peaks: { data: Float32Array; perSecond: number } | null): void {
    this.peaks = peaks;
    this.canvas.hidden = !peaks;
    this.drawWave();
  }

  private drawWave(): void {
    if (!this.peaks) return;
    const c = this.canvas;
    const dpr = window.devicePixelRatio || 1;
    const w = this.scroller.clientWidth, h = c.clientHeight || 60;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = getComputedStyle(c).color;
    const { data, perSecond } = this.peaks;
    const left = this.scroller.scrollLeft;
    const mid = h / 2;
    for (let x = 0; x < w; x++) {
      const a = Math.floor(((left + x) / this.scale) * perSecond);
      const b = Math.max(a + 1, Math.floor(((left + x + 1) / this.scale) * perSecond));
      let peak = 0;
      for (let i = a; i < b && i < data.length; i++) if (data[i] > peak) peak = data[i];
      if (peak > 0) { const bar = Math.max(1, peak * (h - 4)); g.fillRect(x, mid - bar / 2, 1, bar); }
    }
  }

  /* ---------- pointer interaction ---------- */
  private blockFrom(target: EventTarget | null): HTMLElement | null {
    return target instanceof Element ? target.closest<HTMLElement>('.ed-blk') : null;
  }

  private onClick(e: MouseEvent): void {
    const block = this.blockFrom(e.target);
    if (!block) { this.seekAt(e.clientX); return; }
    // Touch selects on tap (pointerdown is left to native scrolling for unselected blocks).
    const id = block.dataset.id!;
    if (block.dataset.tapSelect === 'true') {
      delete block.dataset.tapSelect;
      this.ctx.select(id, { focus: 'none', reveal: false });
    }
  }

  private onPointerDown(e: PointerEvent): void {
    const block = this.blockFrom(e.target);
    if (!block || e.button !== 0) return;
    const { store } = this.ctx;
    const id = block.dataset.id!;
    if (e.shiftKey) { e.preventDefault(); this.ctx.select(id, { mode: 'range', focus: 'none', reveal: false }); return; }
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); this.ctx.select(id, { mode: 'toggle', focus: 'none', reveal: false }); return; }
    if (e.pointerType === 'touch' && !store.selection.has(id)) { block.dataset.tapSelect = 'true'; return; }
    e.preventDefault();
    block.focus({ preventScroll: true });
    if (!store.selection.has(id)) this.ctx.select(id, { focus: 'none', reveal: false });
    else if (store.active !== id) { store.select([...store.selection], id); }
    const cue = store.get(id);
    if (!cue) return;
    const rect = block.getBoundingClientRect();
    const mode = hitZone(e.clientX - rect.left, rect.width, e.pointerType === 'touch' ? 16 : 7);
    const ids = mode === 'move' && store.selection.has(id) ? new Set(store.selection) : new Set([id]);
    const origins = new Map<string, { start: number; end: number }>();
    for (const sid of ids) { const c = store.get(sid); if (c) origins.set(sid, { start: c.start, end: c.end }); }
    const windowMs = 120_000 + (cue.end - cue.start);
    const points = this.ctx.snapEnabled() ? snapCandidates(store.cues, ids, cue.start - windowMs, cue.end + windowMs, [this.ctx.player.time()]) : [];
    this.drag = {
      id, mode, pointerId: e.pointerId, startX: e.clientX, startScroll: this.scroller.scrollLeft,
      orig: { start: cue.start, end: cue.end }, ids, moved: false, origins, points, result: null, el: block
    };
    try { block.setPointerCapture(e.pointerId); } catch { }
  }

  private onPointerMove(e: PointerEvent): void {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointerId) return;
    // Auto-scroll near the edges while dragging.
    const rect = this.scroller.getBoundingClientRect();
    if (e.clientX < rect.left + 24) this.scroller.scrollLeft -= 12;
    else if (e.clientX > rect.right - 24) this.scroller.scrollLeft += 12;
    const dx = e.clientX - d.startX + (this.scroller.scrollLeft - d.startScroll);
    if (!d.moved && Math.abs(dx) < 3) return;
    d.moved = true;
    const r = applyDrag({
      mode: d.mode, start: d.orig.start, end: d.orig.end, delta: pxToMs(dx, this.scale),
      snap: d.points.length ? { points: d.points, threshold: pxToMs(8, this.scale) } : undefined
    });
    d.result = r;
    const shift = r.start - d.orig.start;
    for (const [sid, o] of d.origins) {
      const view = this.blocks.get(sid);
      if (!view) continue;
      const s = sid === d.id ? r.start : o.start + shift;
      const en = sid === d.id ? r.end : o.end + shift;
      view.el.style.left = `${msToPx(s, this.scale)}px`;
      view.el.style.width = `${Math.max(2, msToPx(en - s, this.scale))}px`;
      view.cue = null; // force refresh after commit/cancel
    }
    d.el.classList.add('ed-blk--dragging');
    this.guide.hidden = r.snapped === null;
    if (r.snapped !== null) this.guide.style.transform = `translateX(${msToPx(r.snapped, this.scale)}px)`;
    this.tip.hidden = false;
    this.tip.textContent = `${formatTime(r.start)} → ${formatTime(r.end)}`;
    this.tip.style.transform = `translateX(${msToPx(d.mode === 'end' ? r.end : r.start, this.scale)}px)`;
  }

  private onPointerUp(e: PointerEvent | null): void {
    const d = this.drag;
    if (!d || (e && e.pointerId !== d.pointerId)) return;
    this.drag = null;
    this.endDragUi(d);
    if (!d.moved || !d.result) return;
    if (d.mode === 'move' && d.ids.size > 1) this.ctx.run(`drag-shift:${d.result.start - d.orig.start}`);
    else this.ctx.run(`drag-set:${d.id}:${d.result.start}:${d.result.end}:${d.mode}`);
  }

  cancelDrag(): boolean {
    const d = this.drag;
    if (!d) return false;
    this.drag = null;
    this.endDragUi(d);
    this.render();
    return true;
  }

  private endDragUi(d: DragState): void {
    d.el.classList.remove('ed-blk--dragging');
    this.guide.hidden = true;
    this.tip.hidden = true;
    try { d.el.releasePointerCapture(d.pointerId); } catch { }
    this.schedule();
  }

  /* ---------- keyboard ---------- */
  private onKeyDown(e: KeyboardEvent): void {
    const block = this.blockFrom(e.target);
    if (!block) return;
    const id = block.dataset.id!;
    const { store } = this.ctx;
    if (e.key === 'Escape' && this.cancelDrag()) { e.preventDefault(); return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const sign = e.key === 'ArrowLeft' ? -1 : 1;
      if (e.altKey) this.ctx.run(`nudge:${e.shiftKey ? 'end' : 'start'}:${sign * 100}:${id}`);
      else this.ctx.run(`nudge:move:${sign * (e.shiftKey ? 1000 : 100)}:${id}`);
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const i = store.indexOf(id);
      const n = store.cues.length;
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : Math.min(n - 1, Math.max(0, i + (e.key === 'ArrowUp' ? -1 : 1)));
      if (n) this.ctx.select(store.cues[next].id, { focus: 'timeline', mode: e.shiftKey ? 'range' : 'replace' });
      return;
    }
    if (e.key === 'Enter') { e.preventDefault(); this.ctx.select(id, { focus: 'text' }); }
  }
}
