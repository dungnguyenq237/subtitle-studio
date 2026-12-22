/**
 * Subtitle editor bootstrap: creates the store, player and views, and routes every named action
 * (toolbar, inspector, row buttons, mobile bar, shortcuts) through run().
 */
import { parseSubtitle, type SubtitleError } from '../../core';
import { byId } from '../lib/dom';
import { bindDropzone, readFileInput, type DropzoneHandle, type LoadedInput } from '../lib/dropzone';
import { describe, formatLabel, formatNumber, t, ui } from '../lib/i18n';
import { diagnosticsNotice, renderNotice } from '../lib/notice';
import { setStatus } from '../lib/status';
import { track } from '../lib/analytics';
import type { Ctx, SelectOptions, StatusKind } from './context';
import { announce, closeDialog, confirmDialog, frameTask, openDialog } from './dom';
import { Exporter } from './exporter';
import { FindBar } from './findbar';
import { Inspector } from './inspector';
import { CueList } from './list';
import {
  activeIndexes, duplicateCues, insertSorted, lowerBound, MIN_DURATION, mergeWithNext, newCueAt, removeCues,
  setTiming, shiftByIds, sortByStart, splitCue, updateCue
} from './ops';
import { bindPlayerControls, Player } from './player';
import { Preview } from './preview';
import { Projects } from './projects';
import { Quality, issueLabel } from './quality';
import { bindShortcuts } from './shortcuts';
import { EditorStore } from './store';
import { formatTime, parseTime } from './time';
import { Timeline } from './timeline';
import { decodePeaks } from './waveform';
import type { ProjectSettings } from './types';

export function startEditor(): void {
  const root = byId('editor');
  const statusEl = byId('ed-status');
  const maxBytes = Number(root.dataset.maxBytes) || 10 * 1024 * 1024;
  const store = new EditorStore();
  const status = (kind: StatusKind, text: string) => setStatus(statusEl, kind, text);

  let controls: ReturnType<typeof bindPlayerControls> | null = null;
  const preview = new Preview();

  const player = new Player({
    onTick: () => undefined,
    onState: () => controls?.sync(),
    onMessage: (kind, text) => { status(kind, text); if (kind !== 'success') announce(text); }
  });

  /* ---------- caret memory (split at caret after clicking a button) ---------- */
  let lastCaret: { id: string; pos: number; at: number; text: string } | null = null;
  root.addEventListener('focusout', e => {
    const ta = e.target;
    if (!(ta instanceof HTMLTextAreaElement)) return;
    const id = ta.id === 'ed-insp-text' ? store.active : ta.closest<HTMLElement>('[data-row]')?.dataset.row ?? null;
    if (id) lastCaret = { id, pos: ta.selectionStart, at: Date.now(), text: ta.value };
  });

  const views: Ctx['views'] = {
    revealInList: (id, focus) => list.reveal(id, focus),
    revealInTimeline: (id, focus) => timeline.reveal(id, focus),
    focusText: () => inspector.focusText(),
    caretFor(id) {
      const direct = list.caretFor(id) ?? (store.active === id ? inspector.caret() : null);
      if (direct !== null) return direct;
      const cue = store.get(id);
      if (lastCaret && lastCaret.id === id && Date.now() - lastCaret.at < 15_000 && cue?.text === lastCaret.text) return lastCaret.pos;
      return null;
    }
  };

  function select(id: string, o: SelectOptions = {}): void {
    const mode = o.mode ?? 'replace';
    if (mode === 'toggle') store.toggle(id);
    else if (mode === 'range') store.selectRange(id);
    else store.select([id], id);
    const cue = store.get(id);
    if (cue && mode === 'replace' && (o.seek ?? true) && !player.playing) player.seek(cue.start);
    if (o.reveal !== false || o.focus === 'list' || o.focus === 'timeline') {
      list.reveal(id, o.focus === 'list');
      timeline.reveal(id, o.focus === 'timeline');
    }
    if (o.focus === 'text') requestAnimationFrame(() => inspector.focusText());
  }

  const ctx: Ctx = {
    store, player, views, status, select,
    run: (action, source) => { void run(action, source ?? null); },
    snapEnabled: () => byId<HTMLInputElement>('ed-snap').checked,
    editText(id, text) {
      const cue = store.get(id);
      if (!cue || cue.text === text) return;
      store.commit(ui('actEditText'), updateCue(store.cues, id, { text }), { coalesce: `text:${id}` });
    },
    editTime(id, field, value) {
      const cue = store.get(id);
      if (!cue) return null;
      const ms = parseTime(value);
      if (ms === null) return ui('errTimeFormat');
      const start = field === 'start' ? ms : cue.start;
      const end = field === 'end' ? ms : cue.end;
      if (end - start < MIN_DURATION) return ui(field === 'start' ? 'errStartAfterEnd' : 'errEndBeforeStart');
      const next = setTiming(store.cues, id, start, end);
      if (!next) return ui('errTimeFormat');
      store.commit(ui('actEditTime'), next, { select: [id] });
      announce(ui('timesNow', { n: store.indexOf(id) + 1, start: formatTime(start), end: formatTime(end) }));
      return null;
    }
  };

  const list = new CueList(ctx);
  const timeline = new Timeline(ctx);
  const inspector = new Inspector(ctx);
  const quality = new Quality(ctx);
  const findbar = new FindBar(ctx, (id, from, to) => list.selectRange(id, from, to));
  const exporter = new Exporter(ctx);
  controls = bindPlayerControls(player);
  const projects = new Projects(ctx, {
    settings: (): ProjectSettings => ({ preview: preview.settings, exportFormat: exporter.format }),
    applySettings: s => { if (s.preview) preview.setSettings(s.preview, false); exporter.setFormat(s.exportFormat); },
    confirmDiscard
  });

  /* ---------- playback tick ---------- */
  let playingKey = '';
  player.onTick(time => {
    preview.render(store.cues, time, store.maxDur);
    timeline.setTime(time);
    controls?.syncTime(time);
    const ids = activeIndexes(store.cues, time, store.maxDur).map(i => store.cues[i].id);
    const key = ids.join(',');
    if (key !== playingKey) { playingKey = key; list.setPlaying(new Set(ids)); }
  });

  /* ---------- store → views ---------- */
  const renderInspector = frameTask(() => inspector.render());
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  store.on(changes => {
    if (changes.has('cues')) {
      const last = store.cues[store.cues.length - 1];
      player.virtualDuration = Math.max(30_000, (last ? Math.max(last.end, ...store.cues.slice(-20).map(c => c.end)) : 0) + 5000);
      quality.schedule(changes.has('doc'));
      preview.invalidate();
      preview.render(store.cues, player.time(), store.maxDur);
      controls?.sync();
      if (store.search.query) { clearTimeout(searchTimer); searchTimer = setTimeout(() => findbar.refresh(false), 200); }
    }
    if (changes.has('cues') || changes.has('selection') || changes.has('quality') || changes.has('search')) {
      list.schedule();
      timeline.schedule();
      renderInspector();
    }
    if (changes.has('selection') && player.looping) {
      const cue = store.activeCue();
      player.setLoop(cue ? { start: cue.start, end: cue.end } : null);
    }
    if (changes.has('quality')) quality.render();
    if (changes.has('history')) {
      updateHistoryButtons();
      if (store.dirty) projects.scheduleAutosave();
    }
    if (changes.has('history') || changes.has('project') || changes.has('doc')) projects.renderState();
  });

  function updateHistoryButtons(): void {
    const undoLabel = store.history.undoLabel, redoLabel = store.history.redoLabel;
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-act=undo]')) {
      b.disabled = !undoLabel;
      b.title = undoLabel ? ui('undoAction', { action: undoLabel }) : t('action.undo');
    }
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-act=redo]')) {
      b.disabled = !redoLabel;
      b.title = redoLabel ? ui('redoAction', { action: redoLabel }) : t('action.redo');
    }
  }

  /* ---------- loading subtitles ---------- */
  async function confirmDiscard(): Promise<boolean> {
    if (!store.dirty || !store.cues.length) return true;
    return confirmDialog({ title: ui('discardTitle'), message: ui('discardMessage'), confirm: ui('discardConfirm'), danger: true });
  }

  const notices = byId('ed-notices');
  function showNotices(items: ReturnType<typeof diagnosticsNotice>[]): void {
    const nodes = items.filter((n): n is NonNullable<typeof n> => Boolean(n)).map(renderNotice);
    byId('ed-notices-list').replaceChildren(...nodes);
    notices.hidden = !nodes.length;
  }

  let dropzone: DropzoneHandle | null = null;
  async function loadSubtitle(input: LoadedInput): Promise<void> {
    if (!(await confirmDiscard())) return;
    let doc;
    try { doc = parseSubtitle(input.text, { filename: input.name, lenient: true }); } catch (error) {
      const e = error as SubtitleError;
      status('error', e.code ? describe({ code: e.code, message: e.message, params: e.params }) : t('error.generic', { message: e.message }));
      return;
    }
    if (!doc.cues.length) { status('error', t('error.noCues')); return; }
    store.load({ cues: sortByStart(doc.cues), meta: doc.meta, format: doc.format, name: input.name });
    store.setProject({ id: null, name: null, autosave: false, savedAt: undefined, videoName: store.project.videoName });
    exporter.suggest(doc.format);
    showNotices([diagnosticsNotice(doc.diagnostics)]);
    dropzone?.clear();
    // Select the first cue so the inspector and preview have something to show (no playhead jump).
    store.select([store.cues[0].id]);
    const message = input.source === 'handoff' ? t('drop.handoff', { name: input.name })
      : t('drop.loaded', { name: input.name, format: formatLabel(doc.format), count: formatNumber(doc.cues.length) });
    status('success', message);
    announce(message);
    timeline.render();
    track('editor_opened', { from: doc.format });
  }

  dropzone = bindDropzone(byId('ed-drop'), {
    onLoad: inputs => loadSubtitle(inputs[0]),
    sample: () => ({ name: ui('sampleName'), text: ui('sampleSrt') }),
    onError: message => status('error', message)
  });

  const subInput = byId<HTMLInputElement>('ed-sub-input');
  subInput.addEventListener('change', async () => {
    const file = subInput.files?.[0];
    subInput.value = '';
    if (!file) return;
    try { await loadSubtitle(await readFileInput(file, maxBytes)); } catch (error) { status('error', (error as Error).message); }
  });

  const videoInput = byId<HTMLInputElement>('ed-video-input');
  function openVideo(file: File): void {
    timeline.setPeaks(null);
    syncWaveButton(false);
    player.load(file);
    store.setProject({ videoName: file.name });
  }
  videoInput.addEventListener('change', () => {
    const file = videoInput.files?.[0];
    videoInput.value = '';
    if (file) openVideo(file);
  });

  // Drop anywhere on the editor: media files open as video, everything else as subtitles.
  root.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  root.addEventListener('drop', async e => {
    if ((e.target as Element).closest('[data-dropzone]') || !e.dataTransfer?.files.length) return;
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (/^(video|audio)\//.test(file.type)) { openVideo(file); return; }
    try { await loadSubtitle(await readFileInput(file, maxBytes)); } catch (error) { status('error', (error as Error).message); }
  });

  /* ---------- waveform ---------- */
  let waveOn = false;
  function syncWaveButton(on: boolean): void {
    waveOn = on;
    const b = byId<HTMLButtonElement>('ed-wave-btn');
    b.setAttribute('aria-pressed', String(on));
    byId('ed-wave-label').textContent = on ? ui('hideWaveform') : ui('showWaveform');
  }
  async function toggleWaveform(): Promise<void> {
    if (waveOn) { timeline.setPeaks(null); syncWaveButton(false); return; }
    if (!player.hasMedia || !player.file) { status('info', ui('waveNeedsVideo')); return; }
    const b = byId<HTMLButtonElement>('ed-wave-btn');
    b.dataset.loading = 'true';
    status('loading', ui('waveDecoding'));
    const result = await decodePeaks(player.file, player.duration());
    delete b.dataset.loading;
    if ('error' in result) { status('error', ui(`wave.${result.error}`)); return; }
    timeline.setPeaks(result);
    syncWaveButton(true);
    status('success', ui('waveReady'));
  }

  /* ---------- actions ---------- */
  const undoHint = () => ui('undoHint');
  function requireActive(): ReturnType<typeof store.activeCue> {
    const cue = store.activeCue();
    if (!cue) announce(ui('noSelection'));
    return cue;
  }
  function focusArea(): SelectOptions['focus'] {
    const a = document.activeElement;
    return a?.closest('#ed-tl-track') ? 'timeline' : a?.closest('#ed-list') ? 'list' : 'none';
  }

  async function run(action: string, source: HTMLElement | null): Promise<void> {
    const [name, ...args] = action.split(':');
    const rowId = source?.dataset.id;
    if (rowId && store.get(rowId) && !(store.selection.size === 1 && store.selection.has(rowId))) select(rowId, { reveal: false, seek: name === 'play-from' });
    const time = player.time();
    switch (name) {
      case 'open-subtitle': subInput.click(); return;
      case 'open-video': videoInput.click(); return;
      case 'save': await projects.save(); return;
      case 'save-as': await projects.save(true); return;
      case 'projects': await projects.show(); return;
      case 'export-backup': projects.exportBackup(); return;
      case 'import-backup': projects.chooseBackup(); return;
      case 'delete-all': await projects.removeAll(); return;
      case 'export': await exporter.run(); return;
      case 'help': openDialog(byId<HTMLDialogElement>('ed-help'), byId('ed-help-close')); return;
      case 'search': findbar.focus(); return;
      case 'find-next': findbar.step(1); return;
      case 'find-prev': findbar.step(-1); return;
      case 'replace-one': findbar.replaceOne(); return;
      case 'replace-all': findbar.replaceAll(); return;
      case 'dismiss-notices': notices.hidden = true; return;
      case 'undo': {
        const label = store.undo();
        announce(label ? ui('undone', { action: label }) : ui('nothingToUndo'));
        return;
      }
      case 'redo': {
        const label = store.redo();
        announce(label ? ui('redone', { action: label }) : ui('nothingToRedo'));
        return;
      }

      /* playback */
      case 'play': player.toggle(); return;
      case 'back5': player.seek(time - 5000); return;
      case 'back1': player.seek(time - 1000); return;
      case 'fwd1': player.seek(time + 1000); return;
      case 'fwd5': player.seek(time + 5000); return;
      case 'jump-selected': { const cue = requireActive(); if (cue) player.seek(cue.start); return; }
      case 'play-from': { const cue = requireActive(); if (cue) { player.seek(cue.start); player.play(); } return; }
      case 'loop': {
        if (player.looping) { player.setLoop(null); announce(ui('loopOff')); return; }
        const cue = requireActive();
        if (!cue) return;
        player.setLoop({ start: cue.start, end: cue.end });
        player.seek(cue.start);
        player.play();
        announce(ui('loopOn', { n: store.activeIndex() + 1 }));
        return;
      }

      /* navigation */
      case 'prev': case 'next': {
        const n = store.cues.length;
        if (!n) return;
        let i = store.activeIndex();
        if (i < 0) { const at = activeIndexes(store.cues, time, store.maxDur)[0]; i = at ?? Math.min(n - 1, lowerBound(store.cues, time)); }
        else i = Math.min(n - 1, Math.max(0, i + (name === 'prev' ? -1 : 1)));
        select(store.cues[i].id, { focus: focusArea() });
        return;
      }
      case 'next-issue': {
        const id = quality.nextIssueId();
        if (!id) { announce(ui('qNoIssues')); return; }
        select(id, {});
        const issues = store.quality.byId.get(id) ?? [];
        announce(ui('issueAt', { n: store.indexOf(id) + 1, issues: issues.map(issueLabel).join(', ') || ui('issue.overlap', { value: '' }) }));
        return;
      }
      case 'jump-playing': {
        if (!store.cues.length) return;
        const i = activeIndexes(store.cues, time, store.maxDur)[0] ?? Math.min(store.cues.length - 1, lowerBound(store.cues, time));
        select(store.cues[i].id, { seek: false });
        return;
      }
      case 'select-all': store.selectAll(); announce(ui('selectedCount', { count: store.cues.length })); return;
      case 'edit-text': { const cue = requireActive(); if (cue) select(cue.id, { focus: 'text', seek: false }); return; }

      /* editing */
      case 'add': case 'insert-after': {
        const active = store.activeCue();
        if (name === 'insert-after' && !active) { announce(ui('noSelection')); return; }
        const start = name === 'insert-after' || (active && time >= active.start && time < active.end) ? active!.end : time;
        const cue = newCueAt(store.cues, start);
        const next = insertSorted(store.cues, cue);
        store.commit(ui('actAdd'), next.cues, { select: [cue.id] });
        select(cue.id, { focus: 'text', seek: !player.playing });
        announce(`${ui('added', { n: next.index + 1, start: formatTime(cue.start) })} ${undoHint()}`);
        return;
      }
      case 'delete': {
        const ids = store.targetIds();
        if (!ids.size) { announce(ui('noSelection')); return; }
        const indexes = [...ids].map(id => store.indexOf(id)).sort((a, b) => a - b);
        const remaining = removeCues(store.cues, ids);
        const follow = remaining[Math.min(indexes[0], remaining.length - 1)];
        const message = ids.size === 1 ? ui('deletedOne', { n: indexes[0] + 1 }) : ui('deletedMany', { count: ids.size });
        store.commit(ui('actDelete'), remaining, { select: follow ? [follow.id] : [] });
        status('success', message);
        announce(`${message} ${undoHint()}`);
        return;
      }
      case 'duplicate': {
        const ids = store.targetIds();
        if (!ids.size) { announce(ui('noSelection')); return; }
        const r = duplicateCues(store.cues, ids);
        store.commit(ui('actDuplicate'), r.cues, { select: r.created });
        announce(`${ui('duplicated', { count: r.created.length })} ${undoHint()}`);
        return;
      }
      case 'split': {
        const cue = requireActive();
        if (!cue) return;
        const r = splitCue(store.cues, cue.id, time, views.caretFor(cue.id));
        if (!r) { announce(ui('splitTooShort')); status('warning', ui('splitTooShort')); return; }
        store.commit(ui('actSplit'), r.cues, { select: [r.secondId] });
        announce(`${ui('splitDone', { n: store.indexOf(r.firstId) + 1 })} ${undoHint()}`);
        return;
      }
      case 'merge': {
        const cue = requireActive();
        if (!cue) return;
        const r = mergeWithNext(store.cues, cue.id);
        if (!r) { announce(ui('mergeNoNext')); return; }
        store.commit(ui('actMerge'), r.cues, { select: [r.id] });
        announce(`${ui('merged', { n: store.indexOf(r.id) + 1 })} ${undoHint()}`);
        return;
      }
      case 'set-start': case 'set-end': {
        const cue = requireActive();
        if (!cue) return;
        const start = name === 'set-start' ? time : cue.start;
        const end = name === 'set-end' ? time : cue.end;
        const next = end - start >= MIN_DURATION ? setTiming(store.cues, cue.id, start, end) : null;
        if (!next) { const m = ui(name === 'set-start' ? 'errStartAfterEnd' : 'errEndBeforeStart'); status('error', m); announce(m); return; }
        store.commit(ui(name === 'set-start' ? 'actSetStart' : 'actSetEnd'), next, { select: [cue.id] });
        announce(ui('timesNow', { n: store.indexOf(cue.id) + 1, start: formatTime(start), end: formatTime(end) }));
        return;
      }
      case 'shift-earlier': case 'shift-later': {
        const ids = store.targetIds();
        if (!ids.size) { announce(ui('noSelection')); return; }
        const input = byId<HTMLInputElement>('ed-shift-ms');
        const ms = Math.round(Number(input.value));
        if (!Number.isFinite(ms) || ms <= 0 || ms > 3_600_000) { input.setAttribute('aria-invalid', 'true'); status('error', ui('errShiftMs')); return; }
        input.removeAttribute('aria-invalid');
        const r = shiftByIds(store.cues, ids, name === 'shift-earlier' ? -ms : ms);
        if (!r.applied) { announce(ui('shiftNone')); return; }
        store.commit(ui('actShift'), r.cues);
        announce(`${ui('shifted', { count: ids.size, ms: r.applied })} ${undoHint()}`);
        return;
      }
      case 'nudge': {
        const [mode, deltaRaw, idArg] = args;
        const id = idArg || store.active;
        const cue = store.get(id ?? null);
        if (!cue || !id) { announce(ui('noSelection')); return; }
        const delta = Number(deltaRaw);
        let next;
        if (mode === 'move') {
          const ids = store.selection.has(id) ? new Set(store.selection) : new Set([id]);
          next = shiftByIds(store.cues, ids, delta).cues;
        } else if (mode === 'start') next = setTiming(store.cues, id, Math.min(Math.max(0, cue.start + delta), cue.end - MIN_DURATION), cue.end);
        else next = setTiming(store.cues, id, cue.start, Math.max(cue.start + MIN_DURATION, cue.end + delta));
        if (!next || next === store.cues) return;
        store.commit(ui(mode === 'move' ? 'actMove' : 'actResize'), next, { coalesce: `nudge:${mode}:${id}` });
        const after = store.get(id)!;
        announce(ui('timesNow', { n: store.indexOf(id) + 1, start: formatTime(after.start), end: formatTime(after.end) }));
        return;
      }
      case 'drag-set': {
        const [id, s, e, mode] = args;
        const next = setTiming(store.cues, id, Number(s), Number(e));
        if (!next) return;
        store.commit(ui(mode === 'move' ? 'actMove' : 'actResize'), next, { select: [id] });
        announce(ui('timesNow', { n: store.indexOf(id) + 1, start: formatTime(Number(s)), end: formatTime(Number(e)) }));
        return;
      }
      case 'drag-shift': {
        const r = shiftByIds(store.cues, new Set(store.selection), Number(args[0]));
        if (!r.applied) { timeline.render(); return; }
        store.commit(ui('actMove'), r.cues);
        announce(ui('shifted', { count: store.selection.size, ms: r.applied }));
        return;
      }

      /* timeline */
      case 'zoom-in': timeline.zoomIn(); return;
      case 'zoom-out': timeline.zoomOut(); return;
      case 'zoom-fit': timeline.zoomFit(); return;
      case 'waveform': await toggleWaveform(); return;
    }
  }

  root.addEventListener('click', e => {
    const target = (e.target as Element).closest<HTMLElement>('[data-act]');
    if (!target || (target as HTMLButtonElement).disabled || !root.contains(target)) return;
    if (target.closest('#ed-tbody, #ed-cards') && !target.dataset.id) return;
    ctx.run(target.dataset.act!, target);
  });
  // Close buttons in every editor dialog.
  document.addEventListener('click', e => {
    const button = (e.target as Element).closest<HTMLElement>('[data-dialog-close]');
    const dialog = button?.closest('dialog');
    if (dialog) closeDialog(dialog);
  });

  bindShortcuts(ctx, {
    searchInput: findbar.input,
    onEscape() {
      if (timeline.cancelDrag()) return true;
      if (store.selection.size > 1 && store.active) { store.select([store.active]); return true; }
      return false;
    }
  });

  /* ---------- lifecycle ---------- */
  addEventListener('beforeunload', e => {
    if (store.dirty && store.cues.length) { e.preventDefault(); e.returnValue = ''; }
  });
  addEventListener('pagehide', e => {
    player.pause();
    projects.flush();
    // Keep the object URL when the page may be restored from the back/forward cache.
    if (!e.persisted) player.unload(false);
  });

  updateHistoryButtons();
  controls.sync();
  projects.renderState();
  list.render();
  timeline.render();
  inspector.render();
  quality.render();
  root.dataset.ready = 'true';
}
