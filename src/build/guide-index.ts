/** Guide titles for cross-links (read from frontmatter; falls back to a humanized slug while drafting). */
import { listMarkdown } from './content';

let titles: Map<string, string> | undefined;
export function guideTitle(slug: string): string {
  titles ??= new Map(listMarkdown('guides').map(g => [g.slug, g.data.title ?? g.slug]));
  return titles.get(slug) ?? slug.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
}
