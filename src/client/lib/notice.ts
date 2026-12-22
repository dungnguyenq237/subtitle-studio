import type { LossReport, Diagnostic } from '../../core';
import { el, svgIcon } from './dom';
import { describe, formatLabel, has, t } from './i18n';

export interface Notice {
  kind: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  text?: string;
  items?: string[];
}

export function renderNotice(n: Notice): HTMLElement {
  const icon = n.kind === 'success' ? 'check' : n.kind === 'info' ? 'info' : 'alert';
  return el('div', { className: `notice notice--${n.kind}`, role: n.kind === 'danger' ? 'alert' : undefined },
    svgIcon(icon, 18),
    el('div', {},
      n.title ? el('p', { className: 'notice__title', text: n.title }) : null,
      n.text ? el('p', { text: n.text }) : null,
      n.items?.length ? el('ul', {}, ...n.items.slice(0, 50).map(item => el('li', { text: item })),
        n.items.length > 50 ? el('li', { text: `+${n.items.length - 50}` }) : null) : null));
}

/** Loss report → warning notice (null when lossless). */
export function lossNotice(loss: LossReport): Notice | null {
  if (loss.lossless || !loss.items.length) return null;
  return {
    kind: loss.items.some(i => i.severity === 'error') ? 'danger' : 'warning',
    title: t('output.lossTitle', { format: formatLabel(loss.target) }),
    items: loss.items.map(i => (has(`loss.${i.code}`) ? t(`loss.${i.code}`, { count: i.count }) : i.message))
  };
}

/** Parse diagnostics → info/warning notice (null when none). */
export function diagnosticsNotice(diagnostics: Diagnostic[], title?: string): Notice | null {
  if (!diagnostics.length) return null;
  return {
    kind: diagnostics.some(d => d.severity !== 'info') ? 'warning' : 'info',
    title: title ?? t('output.warnings'),
    items: diagnostics.map(d => describe(d))
  };
}
