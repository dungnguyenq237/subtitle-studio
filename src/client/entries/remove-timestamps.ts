/**
 * Remove timestamps: subtitle files (SRT, VTT, ASS, SBV, TTML) and plain transcripts with "[00:01:02]"-style
 * stamps become clean text. Uses the engine's removeTimestamps(); everything runs locally.
 */
import '../../styles/tools/converter.css';
import { extensionFor, mimeFor, removeTimestamps, replaceExtension, safeFilename } from '../../core';
import { bindDropzone, type LoadedInput } from '../lib/dropzone';
import { createOutput } from '../lib/output';
import { clearStatus, setStatus } from '../lib/status';
import { $, byId, debounce } from '../lib/dom';
import { formatLabel, formatNumber, t, ui } from '../lib/i18n';
import { track } from '../lib/analytics';
import { readOptions, restoreOptions, saveOptions } from '../tools/converter/options';
import { bindPreview, excerpt } from '../tools/converter/preview';
import { errorCode, errorText } from '../tools/converter/messages';

const root = $<HTMLElement>('[data-remove-timestamps]');
if (root) init(root);

const countLines = (text: string): number => (text ? text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split('\n').length : 0);
const countWords = (text: string): number => (text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? []).length;

function init(root: HTMLElement): void {
  const prefKey = 'converter.remove-timestamps';
  const status = byId('status');
  const preview = bindPreview($<HTMLElement>('[data-preview]'));
  let input: LoadedInput | null = null;

  restoreOptions(root, prefKey);
  const output = createOutput(byId('result'), { status, onReset: reset });
  const dropzone = bindDropzone(byId('source'), {
    sample: () => ({ name: ui('sampleName'), text: ui('sample') }),
    onLoad: inputs => {
      input = inputs[0] ?? null;
      if (input?.source === 'handoff') setStatus(status, 'info', t('drop.handoff', { name: input.name }));
      run();
    },
    onClear: reset,
    onError: message => setStatus(status, 'error', message)
  });

  function reset(): void {
    input = null;
    dropzone.clear();
    output.clear();
    preview.hide();
    clearStatus(status);
  }

  function run(): void {
    if (!input) return;
    const source = input;
    const options = readOptions(root);
    try {
      const text = removeTimestamps(source.text, {
        keepBlankLines: options.keepBlankLines === true,
        stripFormatting: options.stripFormatting !== false
      });
      if (!text.trim()) {
        output.clear(); preview.hide();
        setStatus(status, 'error', ui('nothingLeft'));
        return;
      }
      const before = countLines(source.text);
      const after = countLines(text);
      const isSubtitle = source.format !== null && source.format !== 'txt';
      const base = source.source === 'paste' ? ui('defaultFilename') : source.name;
      output.show({
        text,
        filename: safeFilename(replaceExtension(base || ui('defaultFilename'), extensionFor('txt'))),
        mime: mimeFor('txt'),
        handoff: false,
        meta: [
          isSubtitle ? ui('detectedSubtitle', { format: formatLabel(source.format) }) : ui('detectedTranscript'),
          ui('statLines', { count: formatNumber(after) }),
          ui('statRemoved', { count: formatNumber(Math.max(0, before - after)) }),
          ui('statWords', { count: formatNumber(countWords(text)) })
        ]
      });
      preview.show(excerpt(source.text, source.format), excerpt(text));
      setStatus(status, 'success', t('status.done'));
      track('conversion_completed', { tool: 'remove-timestamps', from: source.format ?? 'txt', to: 'txt' });
    } catch (error) {
      output.clear(); preview.hide();
      setStatus(status, 'error', errorText(error));
      track('conversion_failed', { tool: 'remove-timestamps', error: errorCode(error) });
    }
  }

  const rerun = debounce(run, 150);
  $<HTMLElement>('[data-options]', root)?.addEventListener('change', () => {
    saveOptions(root, prefKey);
    rerun();
  });
}
