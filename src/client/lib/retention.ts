/** Favorites and recently used tools, stored locally (slugs only — never file content). */
import { readJson, writeJson } from './storage';

const RECENT = 'ss-recent';
const FAVORITES = 'ss-favorites';
const isSlug = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9-]{1,60}$/.test(s);

export function recentTools(): string[] { return readJson<unknown[]>(RECENT, []).filter(isSlug); }
export function recordRecent(slug: string): void {
  if (!isSlug(slug)) return;
  writeJson(RECENT, [slug, ...recentTools().filter(s => s !== slug)].slice(0, 8));
}
export function favoriteTools(): string[] { return readJson<unknown[]>(FAVORITES, []).filter(isSlug); }
export function isFavorite(slug: string): boolean { return favoriteTools().includes(slug); }
export function toggleFavorite(slug: string): boolean {
  const list = favoriteTools();
  const next = list.includes(slug) ? list.filter(s => s !== slug) : [slug, ...list].slice(0, 30);
  writeJson(FAVORITES, next);
  return next.includes(slug);
}
