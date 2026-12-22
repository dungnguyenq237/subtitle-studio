# Review guide — Subtitle Studio V2

```sh
git checkout feat/subtitle-studio-v2
npm ci
npm run build && npm run preview      # http://127.0.0.1:4173
npm run check                          # typecheck, lint, tests, build, i18n/SEO/AdSense/link checks
```

## 15-minute tour
1. **Homepage `/`** — click *Load sample*: the file is analysed (format, cues, issues) and the recommended tools
   open with the file already loaded (handoff). Try the interactive example (timing slider, SRT/VTT/ASS toggle,
   reading-speed fix).
2. **Subtitle Editor `/subtitle-editor/`** — load the sample, open any local video, play; drag cues on the
   timeline, press `?` for shortcuts, `[`/`]` to set start/end, Ctrl+Z/Ctrl+Shift+Z, *Save project* then
   *Projects* (IndexedDB), export with loss warnings. Narrow the window to see the mobile layout.
3. **Converters** — `/srt-to-vtt/`, `/ass-to-srt/` (loss warnings for styling/positioning), `/subtitle-converter/`
   (capability matrix, target formats limited to compatible ones).
4. **Timing** — `/subtitle-sync/` (offset calculator, partial range), `/subtitle-drift-fixer/` (two points, both
   verified), `/subtitle-frame-rate-converter/`.
5. **Repair & analysis** — `/subtitle-repair/` (safe vs judgment fixes, diff, undo, report),
   `/subtitle-quality-checker/` (thresholds, clickable issues, CSV/JSON), `/subtitle-encoding-fixer/` (candidate
   decodings, mojibake repair), `/batch-subtitle-converter/` (worker, cancel/retry, ZIP).
6. **Languages** — `/bilingual-subtitles/` (manual pair correction), `/subtitle-translator/` (export → import →
   side-by-side → rebuild; on-device translation only appears in browsers that support it).
7. **Localization** — switch the header language to Tiếng Việt (navigates to `/vi/…`), then to العربية (runtime
   translation of shared UI on English pages, RTL header, honest notice). No automatic redirects.
8. **Content** — `/guides/` (25 guides with sample files), `/formats/`, `/glossary/`, `/examples/` (ZIP pack),
   `/privacy/` (storage table matches the code), `/advertising/`.
9. **Themes / offline** — system/light/dark switch; after one visit, go offline and reload a visited page.

## What to scrutinise
- Vietnamese wording on `/vi/` pages (AI drafts; terms flagged by translators are listed in the final report).
- Claims in guides about third-party UIs (VLC, YouTube Studio, CapCut, Premiere Pro) — hedged, but verify.
- `assets/ads-config.json` stays `enabled: false, siteApproved: false, slotId: ""`.
- DEPLOYMENT.md before changing Render: recommended build command `npm ci && npm run build:render`,
  publish dir `dist`, 301 redirects and headers.

## Key files
`IMPLEMENTATION.md` (architecture + checklist) · `TEST-REPORT.md` · `DEPLOYMENT.md` · `SEO-REPORT.md` ·
`ADSENSE-READINESS.md` · `SECURITY.md` · `I18N.md` · `GROWTH.md` · `PREMIUM-ROADMAP.md` · `RESEARCH.md` · `CHANGELOG.md`
