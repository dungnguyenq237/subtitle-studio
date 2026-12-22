/**
 * Reference pages: /examples/ (downloadable sample library) and /glossary/ (defined terms).
 * Content: src/content/pages/examples.json and src/content/pages/glossary.json.
 * Sample files live in public/examples/files/sample-*; the ZIP pack is built by src/build/plugins/sample-packs.ts.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { html } from '../build/html';
import { icon } from '../build/icons';
import { breadcrumbs } from '../build/components';
import { CONTENT_DIR } from '../build/content';
import type { Crumb, PageContext, PageDef } from '../build/types';
import { toolBySlug } from '../site/routes';
import { checkMeta, guideTitle, inlineLinks, resolveHref } from './formats';

const SAMPLES_DIR = join(process.cwd(), 'public', 'examples', 'files');
export const SAMPLE_PACK = '/examples/packs/subtitle-studio-samples.zip';
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';

interface Sample { file: string; title: string; format: string; description: string; tools: string[] }
interface SampleGroup { id: string; heading: string; intro: string; items: Sample[] }
interface Term { id: string; term: string; aka?: string; definition: string; tools: string[]; guides: string[] }

const readJson = <T>(name: string): T => JSON.parse(readFileSync(join(CONTENT_DIR, 'pages', name), 'utf8')) as T;

const size = (bytes: number) => bytes < 1024 ? `${bytes} bytes` : `${(bytes / 1024).toFixed(1)} KB`;
const anchor = (file: string) => 'file-' + file.replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
/** Markdown inline → plain text (for JSON-LD). */
const plain = (md: string) => md.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\\\\/g, '\\');

const MIME: Record<string, string> = { srt: 'application/x-subrip', vtt: 'text/vtt', ttml: 'application/ttml+xml', dfxp: 'application/ttml+xml', txt: 'text/plain' };

function home(ctx: PageContext): Crumb { return { name: ctx.t('breadcrumb.home'), href: ctx.link('home') }; }

const examples: PageDef = {
  id: 'examples',
  path: '/examples/',
  kind: 'reference',
  locales: ['en'],
  sources: ['src/content/pages/examples.json', 'src/pages/reference.ts'],
  render(ctx) {
    const { groups } = readJson<{ groups: SampleGroup[] }>('examples.json');
    for (const item of groups.flatMap(g => g.items)) {
      if (!existsSync(join(SAMPLES_DIR, item.file))) throw new Error(`examples.json references missing file public/examples/files/${item.file}`);
      item.tools.forEach(toolBySlug);
    }
    const crumbs: Crumb[] = [home(ctx), { name: ctx.t('breadcrumb.guides'), href: ctx.link('guides') }, { name: 'Examples', href: ctx.path }];
    const title = 'Free Sample Subtitle Files: SRT, VTT, ASS, TTML';
    const description = 'Download original sample subtitle files in SRT, WebVTT, ASS, SBV and TTML, plus tricky cases: overlaps, drift, broken files, RTL, CJK and bad encodings.';
    checkMeta('examples', title, description);
    const count = groups.reduce((n, g) => n + g.items.length, 0);
    return {
      title, description, breadcrumbs: crumbs, adEligible: true,
      body: html`${breadcrumbs(ctx, crumbs)}
<header class="tool-hero"><div class="tool-hero__text"><p class="eyebrow">Reference</p><h1>Sample subtitle files</h1>
<p class="lead">${count} original subtitle files for testing converters, players and your own workflow — one clean file per format and a set of deliberately tricky cases. Every file was written for Subtitle Studio and contains no copyrighted dialogue.</p></div></header>
<div class="notice notice--info">${icon('info')}<div><p class="notice__title">Free to reuse (CC0)</p><p>All sample files on this page are dedicated to the public domain under <a href="${CC0}" rel="noopener">CC0 1.0</a>. You may copy, modify and redistribute them for any purpose, including commercial use, without asking and without attribution.</p></div></div>
<p class="cluster"><a class="btn btn--primary" href="${SAMPLE_PACK}" download>${icon('download')}<span>Download all samples (ZIP)</span></a> <a class="btn btn--ghost" href="${ctx.link('formats')}">${icon('file-code')}<span>Format reference</span></a></p>
<nav class="section" aria-labelledby="sample-groups"><h2 id="sample-groups" class="visually-hidden">Sample groups</h2><ul class="link-list">${groups.map(g => html`<li><a href="#${g.id}">${icon('folder-open', { size: 16 })}<span>${g.heading} (${g.items.length})</span></a></li>`)}</ul></nav>
${groups.map(group => html`<section class="section" aria-labelledby="${group.id}">
  <h2 id="${group.id}">${group.heading}</h2>
  <p>${group.intro}</p>
  <div class="stack">${group.items.map(item => html`<article class="panel" id="${anchor(item.file)}" aria-labelledby="${anchor(item.file)}-title">
    <h3 class="panel__title" id="${anchor(item.file)}-title">${item.title} <span class="badge">${item.format}</span></h3>
    <p>${inlineLinks(ctx, item.description)}</p>
    <p><strong>Try it with:</strong> ${item.tools.map((slug, i) => html`${i ? ', ' : ''}<a href="${ctx.link('tool:' + slug)}">${ctx.t(`tool.${slug}.name`)}</a>`)}</p>
    <p class="cluster"><a class="btn btn--sm" href="/examples/files/${item.file}" download>${icon('download', { size: 16 })}<span>Download ${item.file}</span></a> <span class="field__hint">${size(statSync(join(SAMPLES_DIR, item.file)).size)}</span></p>
  </article>`)}</div>
</section>`)}
<section class="section prose" aria-labelledby="using">
  <h2 id="using">How to use these files</h2>
  <ul>
    <li>Open any tool and choose a downloaded file, or drag it onto the drop area. Nothing is uploaded: the file is read in your browser.</li>
    <li>Most tools also have a <strong>Load sample</strong> button that loads a small built-in example without downloading anything.</li>
    <li>Some files are broken or encoded on purpose. Your text editor may show them incorrectly — that is the point of the test.</li>
    <li>Annotated walkthroughs of each format are in the <a href="${ctx.link('formats')}">format reference</a>, and step-by-step fixes are in the <a href="${ctx.link('guides')}">guides</a>.</li>
  </ul>
</section>`,
      jsonLd: [{
        '@type': 'CollectionPage',
        name: 'Sample subtitle files',
        url: ctx.absolute(ctx.path),
        license: CC0,
        hasPart: groups.flatMap(g => g.items).map(item => {
          const ext = item.file.split('.').pop() ?? '';
          return { '@type': 'DigitalDocument', name: item.title, url: ctx.absolute(`/examples/files/${item.file}`), encodingFormat: MIME[ext] ?? 'text/plain', license: CC0, description: plain(item.description) };
        })
      }]
    };
  }
};

const glossary: PageDef = {
  id: 'glossary',
  path: '/glossary/',
  kind: 'reference',
  locales: ['en'],
  sources: ['src/content/pages/glossary.json', 'src/pages/reference.ts'],
  render(ctx) {
    const { terms } = readJson<{ terms: Term[] }>('glossary.json');
    const sorted = [...terms].sort((a, b) => a.term.localeCompare(b.term, 'en'));
    const crumbs: Crumb[] = [home(ctx), { name: ctx.t('breadcrumb.guides'), href: ctx.link('guides') }, { name: 'Glossary', href: ctx.path }];
    const title = 'Subtitle Glossary: Cues, CPS, Encoding and More';
    const description = 'Plain-language definitions of subtitle terms: cues, timestamps, timecode, offset, drift, frame rate, reading speed, SDH, encodings, BOM and WebVTT positioning.';
    checkMeta('glossary', title, description);
    const url = ctx.absolute(ctx.path);
    return {
      title, description, breadcrumbs: crumbs, adEligible: true,
      body: html`${breadcrumbs(ctx, crumbs)}
<div class="article">
  <article>
    <header><p class="eyebrow">Reference</p><h1>Subtitle glossary</h1>
      <p class="lead">Short, practical definitions of the terms you meet when editing, converting and syncing subtitles. Each entry links to the tools and guides where the idea matters.</p>
    </header>
    <div class="prose">${sorted.map(term => html`<section id="${term.id}" aria-labelledby="${term.id}-title">
      <h2 id="${term.id}-title">${term.term}</h2>
      ${term.aka ? html`<p><em>Also called: ${term.aka}</em></p>` : ''}
      <p>${inlineLinks(ctx, term.definition)}</p>
      ${term.tools.length || term.guides.length ? html`<p><strong>Related:</strong> ${[
        ...term.tools.map(slug => html`<a href="${ctx.link('tool:' + slug)}">${ctx.t(`tool.${slug}.name`)}</a>`),
        ...term.guides.map(slug => html`<a href="${resolveHref(ctx, 'guide:' + slug)}">${guideTitle(slug)}</a>`)
      ].map((link, i) => html`${i ? ' · ' : ''}${link}`)}</p>` : ''}
    </section>`)}</div>
  </article>
  <aside class="article__aside">
    <nav class="toc" aria-labelledby="terms-title"><h2 id="terms-title">Terms</h2><ol>${sorted.map(term => html`<li><a href="#${term.id}">${term.term}</a></li>`)}</ol></nav>
    <div><h2>More reference</h2><ul class="link-list"><li><a href="${ctx.link('formats')}">${icon('file-code', { size: 16 })}<span>Format reference</span></a></li><li><a href="${ctx.link('examples')}">${icon('download', { size: 16 })}<span>Sample files</span></a></li></ul></div>
  </aside>
</div>`,
      jsonLd: [{
        '@type': 'DefinedTermSet',
        '@id': url + '#terms',
        name: 'Subtitle glossary',
        url,
        inLanguage: 'en',
        hasDefinedTerm: sorted.map(term => ({
          '@type': 'DefinedTerm',
          '@id': `${url}#${term.id}`,
          name: term.term,
          ...(term.aka ? { alternateName: term.aka } : {}),
          description: plain(term.definition),
          url: `${url}#${term.id}`,
          inDefinedTermSet: url + '#terms'
        }))
      }]
    };
  }
};

export const pages: PageDef[] = [examples, glossary];
