/**
 * Single registry of public routes. Navigation, related links, sitemap and hubs derive from here.
 * Tool and guide pages are implemented in src/pages/**; content lives in src/content/**.
 */
export type ToolCategory = 'convert' | 'edit' | 'sync' | 'repair' | 'create' | 'analyze';

export interface ToolRoute {
  slug: string;
  category: ToolCategory;
  /** lucide-static icon name */
  icon: string;
  popular?: boolean;
  related: string[];
  guides: string[];
}

export const TOOL_CATEGORIES: ToolCategory[] = ['convert', 'edit', 'sync', 'repair', 'create', 'analyze'];

export const TOOLS: ToolRoute[] = [
  { slug: 'subtitle-editor', category: 'edit', icon: 'square-pen', popular: true,
    related: ['subtitle-sync', 'subtitle-quality-checker', 'subtitle-repair', 'subtitle-converter'],
    guides: ['edit-srt-files-online', 'avoid-overlapping-captions', 'create-accessible-captions'] },
  { slug: 'subtitle-converter', category: 'convert', icon: 'refresh-cw', popular: true,
    related: ['batch-subtitle-converter', 'srt-to-vtt', 'vtt-to-srt', 'ass-to-srt'],
    guides: ['srt-vs-webvtt-vs-ass', 'preserve-subtitle-formatting', 'troubleshoot-unsupported-subtitle-formats'] },
  { slug: 'srt-to-vtt', category: 'convert', icon: 'arrow-left-right', popular: true,
    related: ['vtt-to-srt', 'subtitle-converter', 'subtitle-sync', 'batch-subtitle-converter'],
    guides: ['convert-srt-to-webvtt', 'srt-vs-webvtt-vs-ass', 'preserve-subtitle-formatting'] },
  { slug: 'vtt-to-srt', category: 'convert', icon: 'arrow-left-right', popular: true,
    related: ['srt-to-vtt', 'vtt-to-txt', 'subtitle-converter', 'subtitle-repair'],
    guides: ['convert-webvtt-to-srt', 'srt-vs-webvtt-vs-ass', 'preserve-subtitle-formatting'] },
  { slug: 'srt-to-txt', category: 'convert', icon: 'file-text',
    related: ['vtt-to-txt', 'remove-timestamps', 'subtitle-translator', 'srt-to-vtt'],
    guides: ['extract-transcript-from-subtitles', 'remove-timestamps-from-subtitles'] },
  { slug: 'vtt-to-txt', category: 'convert', icon: 'file-text',
    related: ['srt-to-txt', 'remove-timestamps', 'vtt-to-srt', 'subtitle-translator'],
    guides: ['extract-transcript-from-subtitles', 'remove-timestamps-from-subtitles'] },
  { slug: 'ass-to-srt', category: 'convert', icon: 'arrow-left-right',
    related: ['srt-to-ass', 'subtitle-converter', 'subtitle-repair', 'srt-to-vtt'],
    guides: ['preserve-subtitle-formatting', 'srt-vs-webvtt-vs-ass'] },
  { slug: 'srt-to-ass', category: 'convert', icon: 'arrow-left-right',
    related: ['ass-to-srt', 'bilingual-subtitles', 'subtitle-converter', 'srt-to-vtt'],
    guides: ['srt-vs-webvtt-vs-ass', 'preserve-subtitle-formatting'] },
  { slug: 'sbv-to-srt', category: 'convert', icon: 'arrow-left-right',
    related: ['srt-to-sbv', 'subtitle-converter', 'srt-to-vtt', 'subtitle-sync'],
    guides: ['add-subtitles-to-youtube', 'troubleshoot-unsupported-subtitle-formats'] },
  { slug: 'srt-to-sbv', category: 'convert', icon: 'arrow-left-right',
    related: ['sbv-to-srt', 'srt-to-vtt', 'subtitle-converter', 'subtitle-quality-checker'],
    guides: ['add-subtitles-to-youtube', 'convert-srt-to-webvtt'] },
  { slug: 'ttml-to-srt', category: 'convert', icon: 'file-code',
    related: ['subtitle-converter', 'srt-to-vtt', 'subtitle-repair', 'batch-subtitle-converter'],
    guides: ['troubleshoot-unsupported-subtitle-formats', 'preserve-subtitle-formatting'] },
  { slug: 'batch-subtitle-converter', category: 'convert', icon: 'files', popular: true,
    related: ['subtitle-converter', 'srt-to-vtt', 'merge-subtitles', 'subtitle-encoding-fixer'],
    guides: ['batch-convert-subtitle-files', 'srt-vs-webvtt-vs-ass'] },
  { slug: 'remove-timestamps', category: 'edit', icon: 'eraser',
    related: ['srt-to-txt', 'vtt-to-txt', 'subtitle-translator', 'subtitle-editor'],
    guides: ['remove-timestamps-from-subtitles', 'extract-transcript-from-subtitles'] },
  { slug: 'merge-subtitles', category: 'edit', icon: 'merge',
    related: ['split-subtitles', 'bilingual-subtitles', 'subtitle-sync', 'subtitle-repair'],
    guides: ['merge-subtitle-files', 'split-subtitles-for-video-parts'] },
  { slug: 'split-subtitles', category: 'edit', icon: 'split',
    related: ['merge-subtitles', 'subtitle-sync', 'subtitle-editor', 'batch-subtitle-converter'],
    guides: ['split-subtitles-for-video-parts', 'merge-subtitle-files'] },
  { slug: 'subtitle-sync', category: 'sync', icon: 'timer', popular: true,
    related: ['subtitle-drift-fixer', 'subtitle-frame-rate-converter', 'subtitle-editor', 'subtitle-quality-checker'],
    guides: ['fix-subtitles-too-early-or-late', 'fix-subtitle-drift', 'use-subtitles-with-vlc'] },
  { slug: 'subtitle-drift-fixer', category: 'sync', icon: 'trending-up', popular: true,
    related: ['subtitle-sync', 'subtitle-frame-rate-converter', 'subtitle-editor', 'subtitle-quality-checker'],
    guides: ['fix-subtitle-drift', 'frame-rates-and-subtitle-sync', 'fix-subtitles-too-early-or-late'] },
  { slug: 'subtitle-frame-rate-converter', category: 'sync', icon: 'gauge',
    related: ['subtitle-drift-fixer', 'subtitle-sync', 'subtitle-converter', 'subtitle-editor'],
    guides: ['frame-rates-and-subtitle-sync', 'fix-subtitle-drift'] },
  { slug: 'subtitle-repair', category: 'repair', icon: 'wrench', popular: true,
    related: ['subtitle-quality-checker', 'subtitle-encoding-fixer', 'subtitle-editor', 'subtitle-converter'],
    guides: ['repair-corrupted-subtitle-files', 'avoid-overlapping-captions', 'troubleshoot-unsupported-subtitle-formats'] },
  { slug: 'subtitle-encoding-fixer', category: 'repair', icon: 'binary',
    related: ['subtitle-repair', 'batch-subtitle-converter', 'subtitle-converter', 'subtitle-quality-checker'],
    guides: ['fix-vietnamese-subtitle-encoding', 'repair-corrupted-subtitle-files'] },
  { slug: 'bilingual-subtitles', category: 'create', icon: 'languages', popular: true,
    related: ['subtitle-translator', 'merge-subtitles', 'srt-to-ass', 'subtitle-sync'],
    guides: ['create-bilingual-subtitles', 'subtitles-for-language-learning'] },
  { slug: 'subtitle-translator', category: 'create', icon: 'book-open',
    related: ['bilingual-subtitles', 'srt-to-txt', 'subtitle-editor', 'remove-timestamps'],
    guides: ['create-bilingual-subtitles', 'subtitles-for-language-learning', 'extract-transcript-from-subtitles'] },
  { slug: 'subtitle-quality-checker', category: 'analyze', icon: 'clipboard-check', popular: true,
    related: ['subtitle-repair', 'subtitle-editor', 'subtitle-sync', 'subtitle-encoding-fixer'],
    guides: ['subtitle-reading-speed', 'avoid-overlapping-captions', 'create-accessible-captions'] }
];

export interface GuideRoute { slug: string; legacy?: string }

/** Guide slugs in recommended reading order. Content: src/content/guides/<slug>.md */
export const GUIDES: GuideRoute[] = [
  { slug: 'fix-subtitles-too-early-or-late', legacy: '/subtitle-delay.html' },
  { slug: 'fix-subtitle-drift' },
  { slug: 'convert-srt-to-webvtt', legacy: '/srt-vtt-conversion.html' },
  { slug: 'convert-webvtt-to-srt' },
  { slug: 'remove-timestamps-from-subtitles' },
  { slug: 'edit-srt-files-online' },
  { slug: 'merge-subtitle-files' },
  { slug: 'split-subtitles-for-video-parts' },
  { slug: 'repair-corrupted-subtitle-files', legacy: '/subtitle-errors.html' },
  { slug: 'fix-vietnamese-subtitle-encoding' },
  { slug: 'create-bilingual-subtitles' },
  { slug: 'subtitles-for-language-learning' },
  { slug: 'subtitle-reading-speed' },
  { slug: 'avoid-overlapping-captions' },
  { slug: 'create-accessible-captions' },
  { slug: 'srt-vs-webvtt-vs-ass' },
  { slug: 'frame-rates-and-subtitle-sync' },
  { slug: 'extract-transcript-from-subtitles' },
  { slug: 'add-subtitles-to-youtube' },
  { slug: 'use-subtitles-with-vlc' },
  { slug: 'import-subtitles-into-capcut' },
  { slug: 'import-subtitles-into-premiere-pro' },
  { slug: 'preserve-subtitle-formatting' },
  { slug: 'batch-convert-subtitle-files' },
  { slug: 'troubleshoot-unsupported-subtitle-formats' }
];

export const FORMATS = ['srt', 'webvtt', 'ass', 'sbv', 'ttml'] as const;
export type FormatRef = typeof FORMATS[number];

/** Legacy v1 URLs and their v2 destinations. Generated as redirect stubs; document 301 rules for Render. */
export const LEGACY_REDIRECTS: Record<string, string> = {
  '/guide.html': '/guides/',
  '/about.html': '/about/',
  '/privacy.html': '/privacy/',
  '/contact.html': '/contact/',
  ...Object.fromEntries(GUIDES.filter(g => g.legacy).map(g => [g.legacy as string, `/guides/${g.slug}/`]))
};

export function toolBySlug(slug: string): ToolRoute {
  const tool = TOOLS.find(t => t.slug === slug);
  if (!tool) throw new Error(`Unknown tool slug: ${slug}`);
  return tool;
}
