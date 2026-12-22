# Subtitle Studio

Free, privacy-first subtitle tools that run entirely in your browser: edit, convert, synchronize, repair,
check and translate subtitle files. No uploads, no account, no watermark.

Live: https://subtitle-studio-wwny.onrender.com · Source: https://github.com/dungnguyenq237/subtitle-studio

## Features

- **Editor** with local video preview, timeline, undo/redo and projects saved in the browser.
- **Converters:** SRT ↔ WebVTT, SRT/VTT → TXT, ASS ↔ SRT, SBV ↔ SRT, TTML/DFXP → SRT, universal and batch (ZIP)
  converters, each with a report of anything the target format cannot represent.
- **Timing:** constant shift, two-point drift fixer, frame-rate conversion, merge and split.
- **Repair & analysis:** structural repair, encoding fixer (UTF-8), quality checker (reading speed, line length,
  overlaps, gaps).
- **Languages:** bilingual subtitles and a translation export/rebuild workflow.
- Guides, format references, glossary and sample files. Installable PWA with offline support.
- Interface in 38 languages; full pages in English, Vietnamese, Spanish, Portuguese and Japanese.

## Development

Requires Node.js ≥ 20.12 (CI uses 22).

```sh
npm ci
npm run dev        # watch + local server
npm run build      # strict production build → dist/
npm run preview    # serve dist/ at http://127.0.0.1:4173
```

| Script | Purpose |
|---|---|
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm test` | Legacy node:test suite + Vitest; `posttest` runs the production build |
| `npm run check:i18n` | Message catalogs and localized content vs English, coverage table |
| `npm run check:seo` | Metadata, canonical, hreflang, JSON-LD, sitemap, robots.txt, duplicates, CSP-safe inline code |
| `npm run check:links` | Internal links, assets and fragments in `dist/`; lists external links |
| `npm run check:adsense` | Ads stay disabled; `ads.txt` and verification meta intact; no ad code |
| `npm run check:adsense:live` | Live `ads.txt`/meta/robots check after deploy |
| `npm run check` | Everything above (CI gate) |

Dist checks read `dist/` or `DIST=<dir>`. Iterate in a scratch dir:
`OUT_DIR=.build-tmp/x npx tsx src/build/build.ts && DIST=.build-tmp/x npm run check:seo`.

## Architecture

Static site generator (TypeScript + esbuild, no framework). Pages are rendered at build time from
`src/pages/**` and content in `src/content/**`; a pure TypeScript subtitle engine (`src/core/`) is shared by
client entries and workers. Details, contracts and decisions: **IMPLEMENTATION.md**. Deployment and headers:
**DEPLOYMENT.md**. Localization: **I18N.md**. SEO: **SEO.md**, **SEO-REPORT.md**. Advertising (disabled):
**ADS.md**, **ADSENSE-READINESS.md**. Security: **SECURITY.md**.

## Privacy

Files are read with browser APIs and never leave the device. No analytics, advertising, third-party scripts or
cookies are active. Preferences (theme, language, favorites, recent tools) and editor projects are stored only
in your browser. Always review output before publishing it.

## Contributing

Issues and pull requests are welcome. Before opening a PR run `npm run check`. Keep imported subtitle text out
of `innerHTML` (lint enforces), add no third-party scripts, and keep `{placeholders}` intact in translations.
Security reports: see SECURITY.md.
