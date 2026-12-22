# SEO implementation (V2)

Detailed per-page intent, audience, terminology and internal-link plan: **SEO-REPORT.md**.
Policy/source research: RESEARCH.md.

## What the build guarantees

- Self-referencing absolute canonical, unique title and description, one `<h1>`, `lang`/`dir` on `<html>`,
  robots meta, Open Graph/Twitter metadata and JSON-LD (`WebPage`, `WebSite`, `BreadcrumbList`) on every page
  (`src/build/layout.ts`).
- Static, indexable localized pages only for `en`, `vi`, `es`, `pt`, `ja`, generated only when a translation is
  complete. Reciprocal `hreflang` (self + `x-default`) in the HTML head and in `sitemap.xml`. Runtime interface
  languages (33 others) are not indexable pages and get no hreflang. No automatic language redirects.
- `sitemap.xml` (git-based `lastmod`, alternates, no noindex pages) and `robots.txt` (allow all + sitemap).
- Legacy V1 URLs → 301 to V2 equivalents (rules in DEPLOYMENT.md; `noindex` stubs as fallback).

## Checks

```sh
npm run build
npm run check:seo     # titles, descriptions, h1, canonical, lang/dir, hreflang reciprocity, JSON-LD, OG,
                      # robots meta, thin content, duplicates, sitemap ↔ pages, robots.txt, CSP-safe inline code
npm run check:links   # internal links/assets/fragments, #missing- placeholders, links to redirect stubs
```

Both read `dist/` (or `DIST=<dir>`) and exit non-zero on errors.

## Limits

No Search Console access, traffic export, verified keyword volumes or ranking measurement was available. These
changes do not guarantee rankings or AdSense approval. Translations are AI-drafted and need native review
(I18N.md). Google no longer shows FAQ rich results; FAQs are kept for readers only.
