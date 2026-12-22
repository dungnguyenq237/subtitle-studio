# Test report — Subtitle Studio V2

Environment: Windows 11, Node 26.15.1, npm 11.21.3, Playwright Chromium 1254 (headless), Lighthouse 13.6.0.
Branch `feat/subtitle-studio-v2`. Date 2026-12-22. All results below were produced by commands actually run;
nothing is estimated. CI (GitHub Actions, Node 22, ubuntu-latest) runs the same blocking steps on push.

## Scope agreed with the owner
End-to-end Playwright suites were descoped for this run. Required gates: **build, type check, lint**.
Unit tests, static checks, a headless smoke test and Lighthouse were run in addition.

## Blocking gates (`npm run check`)

| Step | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` (tsc, strict) | **0 errors** |
| Lint | `npm run lint` (ESLint + typescript-eslint, no-innerHTML rule for client code) | **0 problems** |
| Legacy v1 tests | `node --test tests/*.test.js ads.test.js` | **50 / 50 pass** (unchanged from baseline) |
| Unit tests | `vitest run` | **205 / 205 pass** across 15 files (engine 136, editor 19, advertising/platform 50) |
| Production build | `npm run build` (strict: fails on links to missing pages) | **166 pages**, 21 client entries, 1 worker |
| i18n | `npm run check:i18n` | **0 errors, 0 warnings** — 38/38 languages complete for shared UI; vi/es/pt/ja complete for all 23 tools + homepage |
| SEO | `npm run check:seo` | **0 errors**; remaining warnings only on the noindex `/offline/` utility page |
| AdSense safety | `npm run check:adsense` | **0 errors, 0 warnings** — ads disabled, ads.txt valid, no ad scripts or placeholders |
| Links | `npm run check:links` | **0 errors** (1 warning: the offline page's relative "Try again" link) |

Baseline before V2 (commit `4a991dc`): 50/50 legacy tests passing; no build, typecheck or lint existed.

## Engine coverage highlights (Vitest)
Timestamps (all syntaxes, invalid input), every format parsed and round-tripped (SRT↔VTT↔ASS↔SBV↔TTML↔JSON),
Vietnamese/Arabic/CJK/emoji preserved, BOM/UTF-16/Windows-1252/1258 decoding and mojibake repair, loss reports,
shift incl. negative clamping, two-point drift (both points map exactly), exact 23.976↔25 fps, merge/split,
repair safe vs judgment, quality metrics, bilingual alignment, translation export/import, CSV formula injection,
safe/unique filenames, empty/invalid/20k-cue inputs. Legacy v1 example files reproduce byte-for-byte.

## Headless smoke test (real engine + real UI, Chromium)
Every one of the 22 tool pages was opened, its sample loaded and the output inspected; plus home, tools hub,
`/vi/`, guides, formats, glossary, privacy and editor pages. **0 page errors, 0 console errors.** All converters
produced correct output; sync, drift, frame rate, merge, bilingual produced results; repair, quality, encoding,
batch, split and translator reached their expected interactive states. Homepage recommendations appeared after
loading a file.

Defect found and fixed during this pass: the Encoding Fixer ranked Windows-1251 above valid UTF-8 for
double-encoded Vietnamese text. Fixed in `src/core/encoding.ts` with a regression test.

## Responsive layout
Horizontal overflow check: 14 representative pages (home, tools hub, converter, editor, batch, repair, bilingual,
guide, `/vi/`, `/vi/subtitle-sync/`, `/ja/subtitle-converter/`, formats, glossary, privacy) × 9 widths
(320, 360, 390, 414, 768, 1024, 1280, 1440, 1920) × 2 themes = 252 combinations → **0 overflow** after fixes
(header navigation now collapses below 1024 px; grid items no longer expand to code-sample width).

RTL: Arabic (`?lang=ar`, 390 px) and Persian (`?lang=fa`, 1440 px) on English pages → header/footer `dir="rtl"`,
shared UI translated, honest "page available in English" notice, no overflow.

## Lighthouse (lab, local production build, `node scripts/serve.mjs`)

| Page | Mode | Perf | A11y | Best practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 99 | 100 | 100 | 100 | 1560 ms | 0.000 | 0 ms |
| `/` | desktop | 100 | 100 | 100 | 100 | 461 ms | 0.000 | 0 ms |
| `/vi/` | mobile | 99 | 100 | 100 | 100 | 1710 ms | 0.000 | 0 ms |
| `/vi/` | desktop | 100 | 100 | 100 | 100 | 464 ms | 0.000 | 0 ms |
| `/srt-to-vtt/` | mobile | 99 | 100 | 100 | 100 | 1410 ms | 0.000 | 110 ms |
| `/srt-to-vtt/` | desktop | 100 | 100 | 100 | 100 | 422 ms | 0.000 | 0 ms |
| `/subtitle-editor/` | mobile | 99 | 100 | 100 | 100 | 1710 ms | 0.000 | 0 ms |
| `/subtitle-editor/` | desktop | 100 | 100 | 100 | 100 | 460 ms | 0.000 | 0 ms |
| `/batch-subtitle-converter/` | mobile | 99 | 100 | 100 | 100 | 1410 ms | 0.000 | 101 ms |
| `/batch-subtitle-converter/` | desktop | 100 | 100 | 100 | 100 | 380 ms | 0.000 | 0 ms |
| `/guides/fix-subtitle-drift/` | mobile | 100 | 100 | 100 | 100 | 1260 ms | 0.000 | 0 ms |
| `/guides/fix-subtitle-drift/` | desktop | 100 | 100 | 100 | 100 | 420 ms | 0.000 | 0 ms |

First run found mobile CLS 0.217 on `/` (monospace font swap re-wrapping format chips) and an unnamed brand link
at narrow widths; both fixed and re-measured above. These are lab numbers on localhost, not field Core Web
Vitals; no real-user data exists yet.

## Privacy / network
No third-party requests are made by any page (self-hosted fonts and icons; check:adsense confirms no provider
scripts). Subtitle and video files are read with the File API and never sent; the service worker ignores
cross-origin, non-GET, Range and blob requests. A formal automated network-capture test suite was part of the
descoped E2E work and is **not** claimed here.

## Not verified
- Automated E2E suites (descoped), Firefox/WebKit runs, screen-reader testing with assistive-technology users.
- Native-speaker review of all translations (AI drafts).
- Production deployment behaviour (Render 404 handling, redirects, headers) — owner steps in DEPLOYMENT.md.
- Google crawl, Search Console and AdSense review outcomes.
