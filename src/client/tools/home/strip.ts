/** "Favorites" and "Recently used" strip on the homepage (slugs from localStorage; hidden when empty). */
import { $, el } from '../../lib/dom';
import { favoriteTools, recentTools } from '../../lib/retention';
import { toolLink } from './shared';

const MAX = 6;

function fill(group: HTMLElement | null, slugs: string[]): boolean {
  if (!group) return false;
  const list = $('ul', group)!;
  const items = slugs.map(toolLink).filter((l): l is NonNullable<typeof l> => l !== null).slice(0, MAX)
    .map(link => el('li', {}, el('a', { className: 'chip home-strip__chip', href: link.href }, link.icon(16), el('span', { text: link.name }))));
  list.replaceChildren(...items);
  group.hidden = items.length === 0;
  return items.length > 0;
}

export function initStrip(): void {
  const strip = $('[data-home-strip]');
  if (!strip) return;
  const favorites = favoriteTools();
  const shown = [
    fill($('[data-strip="favorites"]', strip), favorites),
    // Recently used minus favorites already shown, so the strip never repeats itself.
    fill($('[data-strip="recent"]', strip), recentTools().filter(s => !favorites.slice(0, MAX).includes(s)))
  ];
  strip.hidden = !shown.some(Boolean);
}
