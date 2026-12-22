/** Merge Subtitles: combine several files sequentially or on one timeline, with per-file offsets and reordering. */
import '../../styles/tools/timing.css';
import { mergeSubtitles, type Cue, type MergeInput, type SubtitleDocument } from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { byId, debounce } from '../lib/dom';
import { cueTable } from '../lib/cue-table';
import { renderNotice, lossNotice, type Notice } from '../lib/notice';
import { setStatus, clearStatus } from '../lib/status';
import { formatLabel, t, ui } from '../lib/i18n';
import { getPref, setPref } from '../lib/storage';
import {
  bindPrefRadios, bindPrefSelect, countOverlaps, errorMessage, loadDocument, outputName, parseOffset, renderCues, resolveFormat, seconds,
  setInvalid, shortClock
} from '../tools/timing/common';
import { MERGE_SAMPLES } from '../tools/timing/samples';

interface Item { key: number; name: string; doc: SubtitleDocument; offsetText: string }
const TAG = '__mergeSource';
type Tagged = Cue & { [TAG]?: [number, number] };

const status = byId('merge-status');
const list = byId<HTMLOListElement>('merge-list');
const empty = byId('merge-empty');
const template = byId<HTMLTemplateElement>('merge-item-template');
const gapInput = byId<HTMLInputElement>('merge-gap');
const gapWrap = byId('merge-gap-wrap');
const formatSelect = byId<HTMLSelectElement>('merge-format');
const conflictsBox = byId('merge-conflicts');
const preview = byId('merge-preview');
const previewTable = byId('merge-preview-table');

let items: Item[] = [];
let nextKey = 1;

const output = createOutput(byId('merge-output'), { status, onReset: reset });
const dropzone = bindDropzone(byId('merge-source'), {
  sample: () => MERGE_SAMPLES,
  onLoad: add,
  acceptHandoff: true,
  onError: message => setStatus(status, 'error', message)
});

const getMode = bindPrefRadios(document, 'merge-mode', 'timing.merge.mode', () => { syncMode(); run(); });
bindPrefSelect(formatSelect, 'timing.merge.format', () => run());
gapInput.value = String(getPref<number>('timing.merge.gap', 1000));
gapInput.addEventListener('input', debounce(() => {
  if (readGap() !== null) setPref('timing.merge.gap', readGap());
  run();
}, 200));
function syncMode() { gapWrap.hidden = getMode() !== 'sequential'; }
function readGap(): number | null {
  const v = Number(gapInput.value);
  const ok = gapInput.value.trim() !== '' && Number.isFinite(v) && v >= 0 && v <= 3_600_000;
  setInvalid(gapInput, !ok);
  return ok ? Math.round(v) : null;
}

/* ---------- file list ---------- */
function add(inputs: LoadedInput[]) {
  const failed: string[] = [];
  let added = 0;
  for (const input of inputs) {
    try {
      items.push({ key: nextKey++, name: input.name, doc: loadDocument(input), offsetText: '0' });
      added++;
    } catch (error) { failed.push(`${input.name}: ${(error as Error).message}`); }
  }
  render();
  run();
  if (failed.length) setStatus(status, 'error', failed.join(' · '));
  else if (added) setStatus(status, 'success', ui('added', { count: added, total: items.length }));
}

function move(key: number, delta: number, focusKind?: string) {
  const i = items.findIndex(it => it.key === key);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= items.length) return;
  const [item] = items.splice(i, 1);
  items.splice(j, 0, item);
  render();
  run();
  setStatus(status, 'info', ui('moved', { name: item.name, position: j + 1, total: items.length }));
  if (focusKind) {
    const row = list.querySelector<HTMLElement>(`[data-key="${key}"]`);
    const preferred = row?.querySelector<HTMLButtonElement>(`[data-move="${focusKind}"]`);
    (preferred && !preferred.disabled ? preferred : row?.querySelector<HTMLButtonElement>('[data-move]:not(:disabled)'))?.focus();
  }
}

function removeItem(key: number) {
  const i = items.findIndex(it => it.key === key);
  if (i < 0) return;
  const [item] = items.splice(i, 1);
  render();
  run();
  setStatus(status, 'info', ui('removed', { name: item.name }) + (items.length === 1 ? ' ' + ui('needTwo') : ''));
  const next = list.querySelectorAll<HTMLElement>('[data-remove]')[Math.min(i, items.length - 1)];
  (next ?? dropzone.root.querySelector<HTMLElement>('[data-action=choose]'))?.focus();
}

let dragKey: number | null = null;
function render() {
  empty.hidden = items.length > 0;
  list.replaceChildren(...items.map((item, index) => {
    const li = (template.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLLIElement;
    const cues = item.doc.cues;
    li.dataset.key = String(item.key);
    li.querySelector('[data-name]')!.textContent = item.name;
    li.querySelector('[data-name]')!.setAttribute('title', item.name);
    li.querySelector('[data-meta]')!.textContent = ui('itemMeta', {
      position: index + 1, format: formatLabel(item.doc.format), count: cues.length,
      range: `${shortClock(cues[0].start)}–${shortClock(Math.max(...cues.map(c => c.end)))}`
    });
    const up = li.querySelector<HTMLButtonElement>('[data-move="-1"]')!;
    const down = li.querySelector<HTMLButtonElement>('[data-move="1"]')!;
    const del = li.querySelector<HTMLButtonElement>('[data-remove]')!;
    up.setAttribute('aria-label', ui('moveUp', { name: item.name })); up.title = ui('moveUpShort');
    down.setAttribute('aria-label', ui('moveDown', { name: item.name })); down.title = ui('moveDownShort');
    del.setAttribute('aria-label', ui('remove', { name: item.name })); del.title = ui('removeShort');
    up.disabled = index === 0;
    down.disabled = index === items.length - 1;
    up.addEventListener('click', () => move(item.key, -1, '-1'));
    down.addEventListener('click', () => move(item.key, 1, '1'));
    del.addEventListener('click', () => removeItem(item.key));

    const input = li.querySelector<HTMLInputElement>('[data-offset]')!;
    const label = li.querySelector<HTMLLabelElement>('[data-offset-label]')!;
    const hint = li.querySelector<HTMLElement>('[data-offset-hint]')!;
    input.id = `merge-offset-${item.key}`;
    hint.id = `merge-offset-${item.key}-hint`;
    label.htmlFor = input.id;
    label.textContent = ui('offsetLabel', { name: item.name });
    input.setAttribute('aria-describedby', hint.id);
    input.value = item.offsetText;
    setInvalid(input, parseOffset(item.offsetText) === null);
    input.addEventListener('input', () => { item.offsetText = input.value; runSoon(); });

    // Pointer drag via the handle (keyboard users have Move up / Move down).
    const handle = li.querySelector<HTMLElement>('[data-handle]')!;
    handle.addEventListener('pointerdown', () => { li.draggable = true; });
    li.addEventListener('dragstart', e => {
      dragKey = item.key;
      li.dataset.dragging = 'true';
      e.dataTransfer?.setData('application/x-merge-item', String(item.key));
      if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
    });
    li.addEventListener('dragend', () => {
      li.draggable = false; dragKey = null;
      list.querySelectorAll<HTMLElement>('[data-drop],[data-dragging]').forEach(n => { delete n.dataset.drop; delete n.dataset.dragging; });
    });
    li.addEventListener('dragover', e => {
      if (dragKey === null || dragKey === item.key) return;
      e.preventDefault();
      const rect = li.getBoundingClientRect();
      li.dataset.drop = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    });
    li.addEventListener('dragleave', () => { delete li.dataset.drop; });
    li.addEventListener('drop', e => {
      if (dragKey === null || dragKey === item.key) return;
      e.preventDefault(); e.stopPropagation();
      const after = li.dataset.drop === 'after';
      const fromIndex = items.findIndex(it => it.key === dragKey);
      const [moved] = items.splice(fromIndex, 1);
      const target = items.findIndex(it => it.key === item.key) + (after ? 1 : 0);
      items.splice(target, 0, moved);
      dragKey = null;
      render();
      run();
      setStatus(status, 'info', ui('moved', { name: moved.name, position: target + 1, total: items.length }));
    });
    return li;
  }));
}

/* ---------- merge ---------- */
const runSoon = debounce(() => run(), 200);

function run() {
  const clearResult = () => { output.clear(); preview.hidden = true; conflictsBox.replaceChildren(); };
  if (items.length < 2) {
    clearResult();
    if (items.length === 1) setStatus(status, 'info', ui('needTwo'));
    return;
  }
  const offsets = items.map(it => parseOffset(it.offsetText));
  const bad = offsets.findIndex(o => o === null);
  if (bad >= 0) { clearResult(); setStatus(status, 'error', ui('offsetInvalid', { name: items[bad].name })); return; }
  const mode = getMode() === 'timeline' ? 'timeline' : 'sequential';
  const gap = readGap();
  if (mode === 'sequential' && gap === null) { clearResult(); setStatus(status, 'error', ui('gapInvalid')); return; }

  // Tag cue copies with [file, original number] so merged cues can be traced back (the engine gives merged cues new ids).
  const inputs: MergeInput[] = items.map((it, f) => ({
    label: it.name,
    offset: offsets[f] as number,
    cues: it.doc.cues.map((c, j) => ({ ...c, [TAG]: [f, j + 1] }) as Cue)
  }));

  let merged: ReturnType<typeof mergeSubtitles>;
  try { merged = mergeSubtitles(inputs, mode, { gapMs: gap ?? 0 }); } catch (error) {
    clearResult(); setStatus(status, 'error', errorMessage(error)); return;
  }
  const tags = merged.cues.map(c => (c as Tagged)[TAG]);
  const cues = merged.cues.map(c => { const { [TAG]: _tag, ...rest } = c as Tagged; return rest as Cue; });
  if (!cues.length) { clearResult(); setStatus(status, 'error', t('error.noCues')); return; }

  // Conflicts reported by the engine are overlaps between different files; overlaps already inside a file are counted here.
  const where = (index: number) => { const tag = tags[index]; return tag ? { file: tag[0], cue: tag[1], name: items[tag[0]].name } : null; };
  const within = items.reduce((sum, it) => sum + countOverlaps([...it.doc.cues].sort((a, b) => a.start - b.start)), 0);
  const between = merged.conflicts.length;
  const lines = merged.conflicts.map(c => {
    const a = where(c.a), b = where(c.b);
    return ui('conflictItem', {
      a: a ? ui('cueRef', { name: a.name, number: a.cue }) : ui('cueRefMerged', { number: c.a + 1 }),
      b: b ? ui('cueRef', { name: b.name, number: b.cue }) : ui('cueRefMerged', { number: c.b + 1 }),
      overlap: seconds(c.overlapMs)
    });
  });
  const conflictNotice: Notice = between || within
    ? { kind: 'warning', title: ui('conflictsTitle', { count: between }), text: ui('conflictsSummary', { between, within }) + (mode === 'timeline' && between ? ' ' + ui('conflictsTimeline') : ''), items: lines }
    : { kind: 'success', title: ui('conflictsNone') };
  conflictsBox.replaceChildren(renderNotice(conflictNotice));

  try {
    const base = items[0].doc;
    const format = resolveFormat(formatSelect.value, base.format);
    const rendered = renderCues(base, cues, format);
    const notices: (Notice | null)[] = [rendered.loss ? lossNotice(rendered.loss) : null];
    if (format === 'ass' && items.some(it => it.doc.format === 'ass' || it.doc.format === 'ssa') && items.length > 1) notices.push({ kind: 'info', text: ui('assStylesNote') });
    output.show({
      text: rendered.text,
      filename: outputName(items[0].name, format, '.merged'),
      mime: rendered.mime,
      meta: [t('output.cues', { count: cues.length }), ui('filesCount', { count: items.length }), formatLabel(format)],
      notices
    });
  } catch (error) { clearResult(); setStatus(status, 'error', errorMessage(error)); return; }

  previewTable.replaceChildren(cueTable(cues, {
    caption: ui('previewTitle'),
    extra: { header: ui('colSource'), cell: (_cue, i) => { const w = where(i); return w ? ui('cueRef', { name: w.name, number: w.cue }) : ''; } }
  }));
  preview.hidden = false;
  if (status.dataset.kind === 'error') clearStatus(status);
}

function reset() {
  items = [];
  render();
  output.clear();
  preview.hidden = true;
  conflictsBox.replaceChildren();
  previewTable.replaceChildren();
  dropzone.clear();
  clearStatus(status);
}

syncMode();
render();
