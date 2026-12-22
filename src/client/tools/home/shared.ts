/** Helpers shared by the homepage modules. */
import { has, t } from '../../lib/i18n';

export interface ToolLink { href: string; name: string; icon(size: number): Node }

/**
 * Href, localized name and icon for a tool, read from the build-rendered tool cards on this page
 * (the homepage lists every tool), so client code never needs its own route table.
 */
export function toolLink(slug: string): ToolLink | null {
  const card = document.querySelector<HTMLAnchorElement>(`a[data-tool-card="${CSS.escape(slug)}"]`);
  if (!card) return null;
  const svg = card.querySelector('.tool-card__icon svg');
  const key = `tool.${slug}.name`;
  return {
    href: card.getAttribute('href') ?? card.href,
    name: has(key) ? t(key) : card.querySelector('.tool-card__name')?.textContent ?? slug,
    icon(size) {
      if (!svg) return document.createTextNode('');
      const copy = svg.cloneNode(true) as SVGElement;
      copy.setAttribute('width', String(size));
      copy.setAttribute('height', String(size));
      return copy;
    }
  };
}

/** Localized demo cue texts embedded by the build (home.demoCue0…). */
export function demoTexts(): string[] {
  const texts: string[] = [];
  for (let i = 0; has(`home.demoCue${i}`); i++) texts.push(t(`home.demoCue${i}`));
  return texts;
}
