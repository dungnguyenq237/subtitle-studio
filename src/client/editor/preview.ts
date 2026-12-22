/**
 * Subtitle preview overlay: shows every cue active at the playhead (simultaneous cues stack), with safe
 * <i>/<b>/<u> rendering. Appearance settings are preview-only and stored as a local preference.
 */
import type { Cue } from '../../core';
import { byId } from '../lib/dom';
import { getPref, setPref } from '../lib/storage';
import { inlineFragment } from './markup';
import { activeIndexes } from './ops';
import { previewFrom } from './backup';
import { DEFAULT_PREVIEW, type PreviewSettings } from './types';

const PREF = 'editor.preview';

export class Preview {
  private overlay = byId('ed-overlay');
  private stage = byId('ed-stage');
  private shown: Cue[] = [];
  settings: PreviewSettings;

  constructor() {
    let stored: PreviewSettings | undefined;
    try { stored = previewFrom(getPref<unknown>(PREF, undefined)); } catch { stored = undefined; }
    this.settings = stored ?? { ...DEFAULT_PREVIEW };
    this.bindControls();
    this.apply();
  }

  /** Render cues active at `time`. Skips DOM work when the visible set is unchanged. */
  render(cues: readonly Cue[], time: number, maxDur: number): void {
    const active = activeIndexes(cues, time, maxDur).map(i => cues[i]);
    if (active.length === this.shown.length && active.every((c, i) => c === this.shown[i])) return;
    this.shown = active;
    this.overlay.replaceChildren(...active.filter(c => c.text.trim()).map(cue => {
      const line = document.createElement('p');
      line.className = 'ed-overlay__cue';
      line.dir = 'auto';
      const span = document.createElement('span');
      span.append(inlineFragment(cue.text));
      line.append(span);
      return line;
    }));
  }

  /** Force a re-render on the next call (e.g. after edits to the same cue object identity set). */
  invalidate(): void { this.shown = []; }

  setSettings(next: PreviewSettings, persist = true): void {
    this.settings = next;
    this.apply();
    this.syncControls();
    if (persist) setPref(PREF, next);
  }

  private apply(): void {
    const s = this.settings;
    const st = this.stage.style;
    st.setProperty('--pv-size', String(s.size / 100));
    st.setProperty('--pv-color', s.color);
    st.setProperty('--pv-bg', `rgb(0 0 0 / ${s.background}%)`);
    st.setProperty('--pv-margin', `${s.margin}%`);
    this.stage.dataset.position = s.position;
    this.stage.dataset.effect = s.effect;
  }

  private controls() {
    return {
      size: byId<HTMLInputElement>('ed-pv-size'),
      color: byId<HTMLInputElement>('ed-pv-color'),
      background: byId<HTMLInputElement>('ed-pv-bg'),
      position: byId<HTMLSelectElement>('ed-pv-position'),
      margin: byId<HTMLInputElement>('ed-pv-margin'),
      effect: byId<HTMLSelectElement>('ed-pv-effect')
    };
  }

  private syncControls(): void {
    const c = this.controls();
    const s = this.settings;
    c.size.value = String(s.size);
    c.color.value = s.color;
    c.background.value = String(s.background);
    c.position.value = s.position;
    c.margin.value = String(s.margin);
    c.effect.value = s.effect;
    byId('ed-pv-size-out').textContent = `${s.size}%`;
    byId('ed-pv-bg-out').textContent = `${s.background}%`;
    byId('ed-pv-margin-out').textContent = `${s.margin}%`;
  }

  private bindControls(): void {
    const c = this.controls();
    const read = (): PreviewSettings => ({
      size: Number(c.size.value), color: /^#[0-9a-f]{6}$/i.test(c.color.value) ? c.color.value : '#ffffff',
      background: Number(c.background.value),
      position: c.position.value === 'top' ? 'top' : 'bottom',
      margin: Number(c.margin.value),
      effect: c.effect.value === 'outline' ? 'outline' : c.effect.value === 'shadow' ? 'shadow' : 'box'
    });
    for (const input of Object.values(c)) {
      input.addEventListener('input', () => this.setSettings(read()));
      input.addEventListener('change', () => this.setSettings(read()));
    }
    byId('ed-pv-reset').addEventListener('click', () => this.setSettings({ ...DEFAULT_PREVIEW }));
    this.syncControls();
  }
}
