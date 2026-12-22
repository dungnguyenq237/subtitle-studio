/**
 * Generic subtitle converter used by srt-to-vtt, vtt-to-srt, srt-to-txt, vtt-to-txt, ass-to-srt, srt-to-ass,
 * sbv-to-srt, srt-to-sbv, ttml-to-srt and subtitle-converter. Configured by data-* attributes rendered in
 * src/pages/tools/_converters.ts. Everything runs locally; subtitle text is only rendered via textContent.
 */
import '../../styles/tools/converter.css';
import {
  analyzeLoss, compatibleOutputs, extensionFor, formatDuration, mimeFor, parseSubtitle, replaceExtension,
  safeFilename, serializeSubtitle, type OutputFormat, type SubtitleDocument, type SubtitleFormat
} from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { diagnosticsNotice, lossNotice } from '../lib/notice';
import { clearStatus, setStatus } from '../lib/status';
import { $, byId, debounce } from '../lib/dom';
import { formatLabel, pageData, t, ui } from '../lib/i18n';
import { bucket, track } from '../lib/analytics';
import { stashHandoff } from '../lib/handoff';
import { applyVisibility, readOptions, restoreOptions, saveOptions, syncColorValues, type Options } from '../tools/converter/options';
import { serializeOptionsFor, withSpeakerPrefix } from '../tools/converter/serialize';
import { bindPreview, excerpt } from '../tools/converter/preview';
import { errorCode, errorText, wrongFormatNotice, type Suggestion } from '../tools/converter/messages';

const root = $<HTMLElement>('[data-converter]');
if (root) init(root);

function init(root: HTMLElement): void {
  const slug = root.dataset.slug ?? '';
  const expected = (root.dataset.from ?? '').split(',').filter(Boolean) as SubtitleFormat[];
  const fixedTarget = (root.dataset.to || null) as OutputFormat | null;
  let suggest: Record<string, Suggestion> = {};
  try { suggest = JSON.parse(root.dataset.suggest || '{}') as Record<string, Suggestion>; } catch { /* malformed config: no suggestions */ }

  const prefKey = `converter.${slug}`;
  const status = byId('status');
  const formatNoticeBox = $<HTMLElement>('[data-format-notice]', root);
  const detectedHint = $<HTMLElement>('[data-detected]', root);
  const sourceSelect = $<HTMLSelectElement>('[data-opt=source]', root);
  const targetSelect = $<HTMLSelectElement>('[data-opt=target]', root);
  const preview = bindPreview($<HTMLElement>('[data-preview]'));
  const defaultDetectedHint = detectedHint?.textContent ?? '';

  let input: LoadedInput | null = null;

  restoreOptions(root, prefKey);
  syncColorValues(root);
  applyVisibility(root, currentTarget());

  const output = createOutput(byId('result'), { status, onReset: reset });
  const dropzone = bindDropzone(byId('source'), {
    sample: () => ({ name: ui('sampleName'), text: ui('sample') }),
    onLoad: inputs => {
      input = inputs[0] ?? null;
      if (sourceSelect) sourceSelect.value = 'auto';
      if (input?.source === 'handoff') setStatus(status, 'info', t('drop.handoff', { name: input.name }));
      run();
    },
    onClear: reset,
    onError: message => setStatus(status, 'error', message)
  });

  function currentTarget(): OutputFormat {
    return fixedTarget ?? ((targetSelect?.value || 'srt') as OutputFormat);
  }

  function reset(): void {
    input = null;
    dropzone.clear();
    output.clear();
    preview.hide();
    formatNoticeBox?.replaceChildren();
    if (detectedHint) detectedHint.textContent = defaultDetectedHint;
    clearStatus(status);
  }

  /** Limit the target select to formats that make sense for the source (capability matrix). */
  function limitTargets(source: SubtitleFormat): void {
    if (!targetSelect) return;
    let allowed: OutputFormat[] | null;
    try { allowed = compatibleOutputs(source); } catch { allowed = null; }
    for (const option of Array.from(targetSelect.options)) option.disabled = allowed !== null && !allowed.includes(option.value as OutputFormat);
    if (targetSelect.selectedOptions[0]?.disabled) {
      const first = Array.from(targetSelect.options).find(o => !o.disabled);
      if (first) targetSelect.value = first.value;
    }
    applyVisibility(root, currentTarget());
  }

  function showFormatNotice(detected: SubtitleFormat | null): void {
    if (!formatNoticeBox) return;
    if (!expected.length || !detected || expected.includes(detected) || !input) { formatNoticeBox.replaceChildren(); return; }
    const current = input;
    formatNoticeBox.replaceChildren(wrongFormatNotice(detected, expected, suggest[detected], () => {
      stashHandoff(current.name, current.text, pageData().pageId);
    }));
  }

  function outputName(source: LoadedInput, target: OutputFormat): string {
    const base = source.source === 'paste' ? ui('defaultFilename') : source.name;
    return safeFilename(replaceExtension(base || ui('defaultFilename'), extensionFor(target)));
  }

  function convert(): void {
    if (!input) return;
    const source = input;
    const options: Options = readOptions(root);
    const override = typeof options.source === 'string' && options.source !== 'auto' ? options.source as SubtitleFormat : null;
    const detected = source.format;
    const format = override ?? detected ?? expected[0] ?? null;

    if (detectedHint) detectedHint.textContent = detected ? t('format.detected', { format: formatLabel(detected) }) : t('error.unknownFormat');
    showFormatNotice(override ? null : detected);
    if (!format) {
      output.clear(); preview.hide();
      setStatus(status, 'error', t('error.unknownFormat'));
      sourceSelect?.focus();
      return;
    }
    limitTargets(format);
    const target = currentTarget();

    try {
      const parsed: SubtitleDocument = parseSubtitle(source.text, { format, filename: source.name });
      if (!parsed.cues.length) {
        output.clear(); preview.hide();
        setStatus(status, 'error', t('error.noCues'));
        return;
      }
      const doc = options.voicePrefix === true && target !== 'txt' ? withSpeakerPrefix(parsed) : parsed;
      const text = serializeSubtitle(doc, target, serializeOptionsFor(target, options));
      const loss = target === 'txt' ? null : analyzeLoss(doc, target);
      const start = doc.cues.reduce((min, c) => Math.min(min, c.start), Infinity);
      const end = doc.cues.reduce((max, c) => Math.max(max, c.end), 0);
      const subtitleOutput = target !== 'txt' && target !== 'csv' && target !== 'json';

      output.show({
        text,
        filename: outputName(source, target),
        mime: mimeFor(target),
        bom: options.bom === true,
        handoff: subtitleOutput,
        meta: [
          `${formatLabel(format)} → ${formatLabel(target)}`,
          t('output.cues', { count: doc.cues.length }),
          t('output.duration', { time: formatDuration(Math.max(0, end - start)) })
        ],
        notices: [loss ? lossNotice(loss) : null, diagnosticsNotice(parsed.diagnostics)]
      });
      preview.show(excerpt(source.text, format), excerpt(text, target));
      setStatus(status, 'success', t('status.done'));
      track('conversion_completed', { tool: slug, from: format, to: target, cues: bucket(doc.cues.length) });
    } catch (error) {
      output.clear(); preview.hide();
      setStatus(status, 'error', errorText(error));
      track('conversion_failed', { tool: slug, from: format, to: target, error: errorCode(error) });
    }
  }

  /** Large files: show progress first so the status paints before the synchronous conversion. */
  function run(): void {
    if (!input) return;
    if (input.text.length > 300_000) {
      setStatus(status, 'loading', t('status.processing'));
      setTimeout(convert, 30);
    } else convert();
  }

  const rerun = debounce(run, 200);
  const optionsRoot = $<HTMLElement>('[data-options]', root);
  optionsRoot?.addEventListener('input', event => {
    syncColorValues(root);
    // Text and number fields re-convert while typing (debounced); selects and checkboxes on change.
    const target = event.target as HTMLElement;
    if (target instanceof HTMLInputElement && (target.type === 'text' || target.type === 'number' || target.type === 'color')) {
      saveOptions(root, prefKey);
      rerun();
    }
  });
  optionsRoot?.addEventListener('change', event => {
    if (event.target === targetSelect) applyVisibility(root, currentTarget());
    saveOptions(root, prefKey);
    rerun();
  });
}
