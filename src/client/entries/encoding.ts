/** Subtitle Encoding Fixer: compare candidate decodings, pick one manually, repair mojibake, export UTF-8. */
import '../../styles/tools/repair.css';
import {
  candidateDecodings, decodeBytes, detectFormat, extensionFor, fixMojibake, mimeFor, safeFilename,
  type DecodeCandidate, type DecodeResult, type EncodingName
} from '../../core';
import { byId, el } from '../lib/dom';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { setStatus } from '../lib/status';
import { formatLabel, formatNumber, has, ui } from '../lib/i18n';
import { getPref, setPref } from '../lib/storage';
import type { Notice } from '../lib/notice';
import { encodingSample } from '../tools/repair/samples';
import { errorText, splitName, writableFormat } from '../tools/repair/common';

const status = byId('encoding-status');
const panel = byId('encoding-panel');
const bomNote = byId('encoding-bom-note');
const candidatesGroup = byId('encoding-candidates-group');
const candidatesBox = byId('encoding-candidates');
const manual = byId('encoding-manual');
const select = byId<HTMLSelectElement>('encoding-select');
const pasteNote = byId('encoding-paste-note');
const mojibakeBox = byId<HTMLInputElement>('encoding-mojibake');
const bomBox = byId<HTMLInputElement>('encoding-bom');

const PREVIEW_LINES = 8;
const PREVIEW_CHARS = 120;
const MAX_CANDIDATES = 6;

let source: LoadedInput | null = null;
let bytes: Uint8Array | null = null;
let candidates: DecodeCandidate[] = [];

const output = createOutput(byId('encoding-result'), { status, onReset: () => { dropzone.clear(); clearAll(); } });

const encLabel = (name: string) => (has(`ui.enc.${name}`) ? ui(`enc.${name}`) : name);

function previewText(text: string): string {
  return text.replace(/\r\n?/g, '\n').split('\n').filter(line => line.trim()).slice(0, PREVIEW_LINES)
    .map(line => (line.length > PREVIEW_CHARS ? line.slice(0, PREVIEW_CHARS) + '…' : line)).join('\n');
}

function candidateCard(c: DecodeCandidate, index: number): HTMLElement {
  const id = `encoding-candidate-${index}`;
  const radio = el('input', { type: 'radio', name: 'encoding-candidate', id, value: c.encoding, checked: index === 0, 'aria-describedby': `${id}-meta` });
  radio.addEventListener('change', () => { if (radio.checked) { select.value = c.encoding; update(); announceChoice(c.encoding); } });
  return el('div', { className: 'enc-card' },
    radio,
    el('label', { for: id, className: 'enc-card__body' },
      el('span', { className: 'enc-card__head' },
        el('span', { className: 'enc-card__name', text: encLabel(c.encoding) }),
        index === 0 ? el('span', { className: 'badge badge--accent', text: ui('bestGuess') }) : null),
      el('span', { className: 'enc-card__meta', id: `${id}-meta` },
        el('span', { className: `badge badge--${c.confidence === 'high' ? 'success' : c.confidence === 'medium' ? 'info' : 'warning'}`, text: ui(`confidence.${c.confidence}`) }),
        el('span', { className: 'badge', text: ui('score', { score: formatNumber(c.score, 2) }) }),
        el('span', { className: `badge${c.replacements ? ' badge--danger' : ''}`, text: ui('replacements', { count: formatNumber(c.replacements) }) })),
      el('pre', { className: 'enc-card__preview', 'data-user-content': '', text: previewText(c.text) || ' ' })));
}

function announceChoice(encoding: string) {
  setStatus(status, 'info', ui('statusChosen', { encoding: encLabel(encoding) }));
}

function syncRadios() {
  candidatesBox.querySelectorAll<HTMLInputElement>('input[type=radio]').forEach(r => { r.checked = r.value === select.value; });
}

function currentDecode(): DecodeResult | null {
  if (!source) return null;
  if (!bytes) return { text: source.text, encoding: 'utf-8', hadBom: false, confidence: 'low', replacements: (source.text.match(/\uFFFD/g) ?? []).length };
  return decodeBytes(bytes, select.value as EncodingName);
}

function outputFile(text: string): { filename: string; mime: string } {
  const format = writableFormat(detectFormat(text, source?.name).format ?? source?.format);
  const ext = extensionFor(format);
  if (source?.source === 'file') {
    const { stem, ext: original } = splitName(source.name);
    return { filename: safeFilename(stem, original || ext), mime: mimeFor(format) };
  }
  return { filename: safeFilename(source?.source === 'sample' ? splitName(source.name).stem : 'subtitles', ext), mime: mimeFor(format) };
}

function update() {
  if (!source) return;
  let decoded: DecodeResult | null;
  try { decoded = currentDecode(); } catch (error) { setStatus(status, 'error', errorText(error)); return; }
  if (!decoded) return;
  let text = decoded.text;
  const notices: Notice[] = [];
  let fixes = 0;
  if (mojibakeBox.checked) {
    try {
      const fixed = fixMojibake(text);
      text = fixed.text;
      fixes = fixed.fixes;
      notices.push(fixed.changed
        ? { kind: 'success', text: ui('mojibakeFixed', { count: formatNumber(fixed.fixes) }) }
        : { kind: 'info', text: ui('mojibakeNone') });
    } catch (error) { setStatus(status, 'error', errorText(error)); }
  }
  const lost = (text.match(/\uFFFD/g) ?? []).length;
  if (lost) notices.push({ kind: 'warning', title: ui('lostTitle', { count: formatNumber(lost) }), text: bytes ? ui('lostTextFile') : ui('lostTextPaste') });
  notices.push({ kind: 'info', text: ui('uncertainty') });

  bomNote.hidden = !decoded.hadBom;
  if (decoded.hadBom) bomNote.textContent = ui('bomFound', { encoding: encLabel(decoded.encoding) });

  const { filename, mime } = outputFile(text);
  output.show({
    text, filename, mime, bom: bomBox.checked,
    meta: [
      bytes ? ui('decodedAs', { encoding: encLabel(decoded.encoding) }) : ui('pastedMeta'),
      ui('exportAs', { bom: bomBox.checked ? ui('withBom') : ui('withoutBom') }),
      formatLabel(detectFormat(text, source.name).format),
      ...(fixes ? [ui('fixesMeta', { count: formatNumber(fixes) })] : [])
    ],
    notices
  });
}

function load(input: LoadedInput) {
  source = input;
  // The sample is mojibake text that was saved as UTF-8: give it bytes so the candidate view is demonstrated too.
  bytes = input.bytes ?? (input.source === 'sample' ? new TextEncoder().encode(input.text) : null);
  panel.hidden = false;
  if (bytes) {
    try { candidates = candidateDecodings(bytes).slice(0, MAX_CANDIDATES); } catch (error) { candidates = []; setStatus(status, 'error', errorText(error)); }
    candidatesBox.replaceChildren(...candidates.map(candidateCard));
    candidatesGroup.hidden = !candidates.length;
    manual.hidden = false;
    pasteNote.hidden = true;
    select.disabled = false;
    const first = candidates[0]?.encoding ?? input.encoding;
    select.value = (Array.from(select.options).some(o => o.value === first) ? first : 'utf-8');
  } else {
    candidates = [];
    candidatesBox.replaceChildren();
    candidatesGroup.hidden = true;
    manual.hidden = true;
    pasteNote.hidden = false;
  }
  // Suggest the mojibake repair when the decoded text shows typical mis-decoded UTF-8 sequences.
  let suggested: boolean;
  try {
    const base = currentDecode();
    const probe = base ? fixMojibake(base.text) : null;
    suggested = Boolean(probe?.changed && probe.fixes > 0);
  } catch { suggested = false; }
  mojibakeBox.checked = suggested;
  update();
  setStatus(status, suggested ? 'warning' : 'info', suggested
    ? ui('statusMojibake', { name: input.name })
    : bytes ? ui('statusLoaded', { name: input.name, count: formatNumber(candidates.length) }) : ui('statusPasted'));
}

function clearAll() {
  source = null; bytes = null; candidates = [];
  candidatesBox.replaceChildren();
  panel.hidden = true;
  output.clear();
  setStatus(status, 'info', '');
}

select.addEventListener('change', () => { syncRadios(); update(); announceChoice(select.value); });
mojibakeBox.addEventListener('change', update);
bomBox.checked = getPref<boolean>('encoding.bom', false) === true;
bomBox.addEventListener('change', () => { setPref('encoding.bom', bomBox.checked); update(); });

const dropzone = bindDropzone(byId('encoding-source'), {
  onLoad: list => { if (list[0]) load(list[0]); },
  sample: encodingSample,
  onClear: clearAll,
  onError: message => setStatus(status, 'error', message)
});
