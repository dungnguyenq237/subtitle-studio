# Changelog

All notable changes to Subtitle Studio. Dates are UTC.

## [2.0.0] — 2026-12-22 (feature branch `feat/subtitle-studio-v2`, not yet deployed)

### Added
- Static site generator (TypeScript + esbuild): per-route code splitting, generated sitemap with hreflang
  alternates, robots.txt, ads.txt, runtime language catalogs and legacy URL redirect stubs.
- Shared subtitle engine (`src/core`): SRT, WebVTT, ASS, SSA, SBV, TTML, DFXP and TXT input; SRT, WebVTT, ASS,
  SBV, TTML, TXT, CSV and JSON output; encoding detection (UTF-8/BOM, UTF-16, Windows-1252/1258 and more);
  explicit loss reports for styling, positioning, identifiers and metadata.
- 22 dedicated tools with their own pages, plus the Subtitle Editor with local video preview and timeline.
- Guides (25), format references, examples library, glossary and trust pages.
- New design system with light, dark and system themes; self-hosted Inter and JetBrains Mono.
- Indexable pages in English, Vietnamese, Spanish, Portuguese and Japanese; shared interface translated
  at runtime into all 38 existing interface languages.
- Favorites, recently used tools, cross-tool handoff (no re-selecting files), installable PWA with offline support.
- Fail-closed advertising eligibility (language, page type, consent, approval) — advertising remains disabled.

### Changed
- Old URLs (`/guide.html`, `/about.html`, `/privacy.html`, `/contact.html`, `/subtitle-delay.html`,
  `/srt-vtt-conversion.html`, `/subtitle-errors.html`) redirect to their V2 equivalents.
- `npm test` runs the legacy and new unit tests and then the production build.

### Preserved
- AdSense publisher verification (`ca-pub-4289587558749574`) and `ads.txt`; advertising stays off.
- The 38 interface languages and their right-to-left support.

## [1.x] — 2026-11 to 2026-12
See `git log` before commit `2448636` and the in-site changelog (`/changelog/`).
