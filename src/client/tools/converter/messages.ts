/** Shared converter messages: errors and the wrong-format notice (with a link to the better tool). */
import { SubtitleError, type SubtitleFormat } from '../../../core';
import { el, svgIcon } from '../../lib/dom';
import { describe, formatLabel, t, ui } from '../../lib/i18n';

export interface Suggestion { href: string; name: string }

export function isSubtitleError(error: unknown): error is SubtitleError {
  return error instanceof SubtitleError
    || (typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'SubtitleError' && typeof (error as { code?: unknown }).code === 'string');
}

/** Localized, user-facing text for an error thrown while converting. */
export function errorText(error: unknown): string {
  if (isSubtitleError(error)) return describe(error);
  const message = error instanceof Error ? error.message : String(error);
  return t('error.generic', { message });
}

export function errorCode(error: unknown): string {
  return isSubtitleError(error) ? error.code : 'unexpected';
}

export function wrongFormatNotice(detected: SubtitleFormat, expected: SubtitleFormat[], suggestion: Suggestion | undefined, onFollow?: () => void): HTMLElement {
  const link = suggestion ? el('a', { href: suggestion.href, text: suggestion.name }) : null;
  if (link && onFollow) link.addEventListener('click', onFollow);
  return el('div', { className: 'notice notice--warning' },
    svgIcon('alert', 18),
    el('div', {},
      el('p', { className: 'notice__title', text: ui('wrongFormatTitle') }),
      el('p', { text: ui('wrongFormat', { detected: formatLabel(detected), expected: expected.map(formatLabel).join(' / ') }) }),
      link ? el('p', {}, ui('suggestTool') + ' ', link) : null));
}
