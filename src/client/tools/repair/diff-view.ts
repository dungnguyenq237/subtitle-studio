/** Renders a line diff as accessible DOM (markers + text, never colour alone). */
import { el } from '../../lib/dom';
import { formatNumber, ui } from '../../lib/i18n';
import { diffLines, hunks, type DiffOp } from './diff';

const MAX_ROWS = 1500;

export interface DiffViewResult { node: HTMLElement; added: number; removed: number; tooLarge: boolean }

function row(op: DiffOp): HTMLElement {
  const oldNum = op.type === 'ins' ? '' : String(op.a + 1);
  const newNum = op.type === 'del' ? '' : String(op.b + 1);
  const mark = op.type === 'del' ? '−' : op.type === 'ins' ? '+' : ' ';
  const label = op.type === 'del' ? ui('diffRemoved') : op.type === 'ins' ? ui('diffAdded') : '';
  const text = op.text === '' ? ' ' : op.text;
  const content = op.type === 'del'
    ? el('del', { className: 'diff-del diff__text', 'data-user-content': '' }, text)
    : op.type === 'ins'
      ? el('ins', { className: 'diff-ins diff__text', 'data-user-content': '' }, text)
      : el('span', { className: 'diff__text', 'data-user-content': '' }, text);
  return el('div', { className: `diff__row diff__row--${op.type}` },
    el('span', { className: 'diff__num', 'aria-hidden': 'true', text: oldNum }),
    el('span', { className: 'diff__num', 'aria-hidden': 'true', text: newNum }),
    el('span', { className: 'diff__mark', 'aria-hidden': 'true', text: mark }),
    label ? el('span', { className: 'visually-hidden', text: label + ' ' }) : null,
    content);
}

export function renderDiff(before: string, after: string): DiffViewResult {
  const result = diffLines(before, after);
  if (!result) {
    return { node: el('p', { className: 'field__hint', text: ui('diffTooLarge') }), added: 0, removed: 0, tooLarge: true };
  }
  if (!result.added && !result.removed) {
    return { node: el('p', { className: 'field__hint', text: ui('diffNone') }), added: 0, removed: 0, tooLarge: false };
  }
  const { hunks: groups, skippedAfter } = hunks(result.ops, 2);
  const container = el('div', { className: 'diff', role: 'region', tabIndex: 0, 'aria-label': ui('diffTitle') });
  let rows = 0;
  let truncated = false;
  for (const group of groups) {
    if (group.skippedBefore) container.append(el('div', { className: 'diff__skip', text: ui('diffSkipped', { count: formatNumber(group.skippedBefore) }) }));
    for (const op of group.ops) {
      if (rows >= MAX_ROWS) { truncated = true; break; }
      container.append(row(op));
      rows++;
    }
    if (truncated) break;
  }
  if (truncated) container.append(el('div', { className: 'diff__skip', text: ui('diffTruncated', { count: formatNumber(MAX_ROWS) }) }));
  else if (skippedAfter) container.append(el('div', { className: 'diff__skip', text: ui('diffSkipped', { count: formatNumber(skippedAfter) }) }));
  return { node: container, added: result.added, removed: result.removed, tooLarge: false };
}
