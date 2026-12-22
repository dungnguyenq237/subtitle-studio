/** /tools/ hub: filter tool cards by name and summary. Without JavaScript every tool stays visible. */
import { $, $$, debounce, el } from '../../lib/dom';
import { t } from '../../lib/i18n';

const h = (key: string, vars?: Record<string, string | number>) => t('home.' + key, vars);

/** Lowercase, accent-insensitive, collapsed whitespace — "Tiếng" matches "tieng". */
export const normalize = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();

export function initHub(): void {
  const found = $<HTMLInputElement>('#hub-search');
  if (!found) return;
  const input: HTMLInputElement = found;
  const status = $('#hub-search-status');
  const items = $$('[data-hub-item]').map(node => ({ node, text: normalize(node.textContent ?? '') }));
  const groups = $$('[data-hub-group]');
  const jumps = $$<HTMLAnchorElement>('[data-jump]');
  const total = items.length;
  const helper = $('.hub-helper');

  const clear = el('button', { type: 'button', className: 'btn btn--ghost btn--sm hub-search__clear', hidden: true, text: h('hubClear'),
    on: { click: () => { input.value = ''; apply(); input.focus(); } } });
  input.parentElement?.append(clear);

  function apply() {
    const query = normalize(input.value);
    const terms = query.split(' ').filter(Boolean);
    let shown = 0;
    for (const item of items) {
      const match = terms.every(term => item.text.includes(term));
      item.node.hidden = !match;
      if (match) shown++;
    }
    for (const group of groups) {
      const visible = $$('[data-hub-item]', group).some(n => !n.hidden);
      group.hidden = !visible;
      const jump = jumps.find(j => j.dataset.jump === group.dataset.hubGroup);
      if (jump) jump.parentElement!.hidden = !visible;
    }
    clear.hidden = !query;
    // While searching, results move up: the symptom helper steps aside.
    if (helper) helper.hidden = Boolean(query);
    if (!status) return;
    status.dataset.kind = shown ? 'info' : 'warning';
    status.textContent = !query ? '' : shown ? h('hubResults', { count: shown, total }) : h('hubNone', { query: input.value.trim() });
  }

  input.addEventListener('input', debounce(apply, 120));
  input.addEventListener('keydown', e => { if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; apply(); } });
  // Restore a query kept by the browser on back/forward navigation.
  if (input.value) apply();
}
