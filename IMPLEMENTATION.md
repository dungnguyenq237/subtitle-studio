# Subtitle Studio V2 — Implementation record

Branch `feat/subtitle-studio-v2`, based on `fix/adsense-review` @ `4a991dc` (AdSense fixes included).
`main` at start: `5661c94` — never merged or pushed to by this work. Production (Render) untouched.
Baseline before V2: `npm test` → 50/50 passing (node:test, legacy v1 suite).

## Architecture & contracts (read before changing code)

Static site generated at build time; no server runtime. `npm run build` → `dist/` (Render static publish dir).

| Area | Location | Notes |
|---|---|---|
| Site config | `src/site/config.ts` | Canonical origin (`SITE_URL` env override), repo, size limits |
| Route registry | `src/site/routes.ts` | Tools (slug, category, icon, related, guides), guides, formats, legacy redirects. Single source for menus, hubs, related links |
| Subtitle engine | `src/core/` | **Only** import from `src/core/index.ts`. Pure TS, no DOM. Integer ms. Contract types in `src/core/types.ts` |
| Build | `src/build/` | `build.ts` orchestrates esbuild + page rendering + sitemap/robots/ads.txt/i18n + plugins |
| Page modules | `src/pages/**/*.ts` | Each exports `pages: PageDef[]` (or a function returning them). Files/dirs starting with `_` are helpers (not scanned) |
| Tool pages | `defineToolPage()` in `src/build/tool-page.ts` | Standard layout; tool supplies workspace markup + client entry |
| UI kit (build) | `src/build/components.ts` | `dropzone`, `outputPanel`, `statusRegion`, `field`, `selectControl`, `checkbox`, `breadcrumbs`, `faqList`, `toolCard`, `privacyNote`, `codeBlock`, `inline`/`markdown` |
| UI kit (client) | `src/client/lib/` | `bindDropzone`, `createOutput`, `setStatus`, `toast`, `cueTable`, `renderNotice`/`lossNotice`/`diagnosticsNotice`, `downloadText`/`downloadBlob`/`copyText`, `t`/`ui`/`describe`, storage/prefs, handoff, retention, analytics |
| Client entries | `src/client/entries/<name>.ts` | Bundled separately (code-split). Pages list entry names in `entries`. `app` is on every page |
| Workers | `src/workers/<name>.worker.ts` | URL available client-side via `pageData().workers[name]` |
| Styles | `src/styles/` | `main.css` global (tokens, base, layout, components, tool, prose). Tool-specific CSS: import a CSS file from the tool's client entry (esbuild emits a per-entry stylesheet, linked automatically) |
| Messages | `src/i18n/messages/<lang>/<namespace>.json` | `common`+`tools` for all 38 languages; `core` for page locales. See README there |
| Tool content | `src/content/tools/<locale>/<slug>.json` | Prose + `ui` strings (client: `ui('key')`). A locale page is generated only when complete |
| Guides | `src/content/guides/<slug>.md` | Frontmatter + Markdown. Rendered by `src/pages/guides.ts` |
| Advertising | `src/advertising/`, `assets/ads-config.json` | Disabled; fail-closed eligibility. `assets/ads-config.json` is the single config source |

### Rules
- Imported subtitle text is untrusted: client code renders with `textContent`/`el()` only (lint forbids `innerHTML`).
- No network requests carrying user data. No third-party scripts. Advertising and analytics stay disabled.
- Locales: indexable static pages for `en, vi, es, pt, ja` (paths `/`, `/vi/…`). Other 35 interface languages:
  runtime translation of shared UI on English pages (header, footer, menus, shared controls), with an honest notice.
- Never auto-redirect by language. hreflang alternates are emitted only between existing complete pages.
- Build in a scratch dir while iterating: `OUT_DIR=.build-tmp/<name> npx tsx src/build/build.ts`.
  Final: `npm run build` (strict: fails on links to missing pages).

### Tool page module pattern
```ts
// src/pages/tools/srt-to-vtt.ts
import { defineToolPage } from '../../build/tool-page';
import { html } from '../../build/html';
import { dropzone, outputPanel, statusRegion, checkbox } from '../../build/components';

export const pages = [defineToolPage({
  slug: 'srt-to-vtt',
  entries: ['converter'],
  workspace: (ctx, ui) => html`
    <div class="workspace__grid">
      <div class="workspace__options">
        ${dropzone(ctx, { id: 'source' })}
        ${checkbox({ id: 'keep-ids', label: ui('keepIds') })}
        ${statusRegion('status')}
      </div>
      ${outputPanel(ctx, { id: 'result', next: ['subtitle-sync', 'subtitle-editor'] })}
    </div>`
})];
```
Content JSON (`src/content/tools/en/srt-to-vtt.json`): `meta{title,description}`, `h1`, `intro`, `ui{}`, `steps[]`,
`example{input,output}`, `sections[{heading,body}]`, `limitations[]`, `faq[{q,a}]`.

## Checklist

### Phase 0 — audit & setup
- [x] Repository audit, docs read, baseline tests (50/50)
- [x] Branch `feat/subtitle-studio-v2` from `fix/adsense-review`
- [x] Toolchain: TypeScript, esbuild, ESLint, Vitest; scripts in package.json
- [x] RESEARCH.md (policies, specs, competitors)

### Phase 1 — foundation
- [x] Build system, page model, layout (head metadata, hreflang, JSON-LD, header, footer)
- [x] Design tokens (light/dark/system), base/layout/component CSS, self-hosted fonts
- [x] Client runtime: theme, menus, language switching (static + runtime), favorites, share, recent
- [x] Engine contract (`src/core/types.ts`, `src/core/index.ts`)
- [x] Engine implementation + unit tests

### Phase 2–3 — tools
- [x] Converters: srt-to-vtt, vtt-to-srt, srt-to-txt, vtt-to-txt, ass-to-srt, srt-to-ass, sbv-to-srt, srt-to-sbv, ttml-to-srt, subtitle-converter, remove-timestamps
- [x] Timing & structure: subtitle-sync, subtitle-drift-fixer, subtitle-frame-rate-converter, merge-subtitles, split-subtitles
- [x] Repair & analysis: subtitle-repair, subtitle-quality-checker, subtitle-encoding-fixer, batch-subtitle-converter
- [x] Languages: bilingual-subtitles, subtitle-translator
- [x] Homepage + /tools/ hub

### Phase 4 — editor
- [x] /subtitle-editor/: video preview, table, inspector, timeline, shortcuts, undo/redo, IndexedDB projects

### Phase 5 — content
- [x] 25 guides + hub; formats (5) + hub; examples; glossary
- [x] Trust pages: about, contact, privacy, terms, accessibility, advertising, changelog

### Phase 6 — localization & SEO
- [x] common/tools catalogs for all 38 languages
- [x] vi/es/pt/ja tool content, homepage, core diagnostics
- [x] Sitemap with alternates, robots, legacy redirects (stubs + documented 301s)

### Phase 7–8 — platform
- [x] Advertising eligibility (language registry, page type, consent boundary) — disabled
- [x] Analytics boundary (disabled), PWA (manifest, icons, service worker, offline), 404

### Phase 9–10 — quality & delivery
- [x] check:seo, check:links, check:adsense, check:i18n scripts; CI workflow
- [x] Typecheck, lint, unit tests, production build all green
- [x] Docs: DEPLOYMENT, SEO-REPORT, ADSENSE-READINESS, GROWTH, PREMIUM-ROADMAP, TEST-REPORT, CHANGELOG, REVIEW-GUIDE
- [x] Push feature branch (never main)

## Outcome (2026-12-22)
All checklist items are implemented and verified with build, typecheck, lint, 255 automated tests, static
checks, a headless smoke test of every tool and Lighthouse (see TEST-REPORT.md). Owner-only/external items
(Render settings, DNS, Search Console, AdSense review, CMP, native translation review) are documented in
DEPLOYMENT.md and ADSENSE-READINESS.md and were deliberately not performed.

## Decisions
- **esbuild + custom static generator** instead of a framework: tiny dependency surface, exact control over
  HTML output (SEO), per-route code splitting, works with Render static hosting.
- **Root `index.html` mirror**: the existing Render build runs `npm test` then copies root files into `dist/`.
  `npm test` now triggers the full build via `posttest`, and the build mirrors `dist/index.html` to the root so
  that legacy copy step cannot overwrite the V2 homepage. Recommended Render command: `npm ci && npm run build`.
- **Legacy v1 files** (`core.js`, `app.js`, `assets/i18n*`, old HTML) are kept for the existing test-suite and
  backwards compatibility; old URLs get redirect stubs to their V2 equivalents.
- E2E/Playwright suites were explicitly descoped by the owner for this run; verification = build, typecheck,
  lint, unit tests and static checks.
