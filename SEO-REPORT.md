# SEO report (V2)

**No keyword volume, ranking, click or impression data was available** for this work (no Search Console or
third-party keyword tool access). Terminology below is drawn from how the tasks are naturally described
(format names, player/editor names, problem phrasing), not from measured demand. Nothing here guarantees
indexing, rankings or traffic. Measurement plan: GROWTH.md.

Source of truth for routes: `src/site/routes.ts`. Implementation: `src/build/layout.ts` (head metadata,
hreflang, JSON-LD), `src/build/build.ts` (sitemap, robots), checks in `scripts/check-seo.ts` and
`scripts/check-links.ts`.

## Site-wide implementation

| Item | Implementation |
|---|---|
| Canonical | Absolute, self-referencing `SITE_URL + path` on every page (`check:seo` enforces) |
| Titles/descriptions | Per page from content JSON / frontmatter; `check:seo` fails on duplicates, warns > 65 chars (titles) and outside 70–170 chars (descriptions; CJK thresholds scaled) |
| Headings | Exactly one `<h1>` per page (enforced) |
| Languages | Static, indexable pages for `en`, `vi`, `es`, `pt`, `ja` only when the translation is complete (build skips incomplete files). Reciprocal `hreflang` + self + `x-default` (English) in HTML **and** sitemap; `check:seo` verifies reciprocity and that targets exist. No automatic language redirects. The other 33 interface languages translate shared UI at runtime on English URLs and are not separate indexable pages. |
| Structured data | JSON-LD `WebPage`, `WebSite` (home), `BreadcrumbList`; page-specific nodes where content supports them. FAQ rich results are no longer shown by Google (see RESEARCH.md); visible FAQs remain for users, not for rich results. |
| Sitemap | `dist/sitemap.xml` with `lastmod` from git history and `xhtml:link` alternates; noindex pages excluded; `check:seo` cross-checks pages ↔ sitemap |
| robots.txt | Allows all, references the sitemap; CSS/JS under `/_app/` crawlable (enforced) |
| Legacy URLs | 7 V1 URLs → 301 to V2 equivalents (DEPLOYMENT.md); fallback stubs are `noindex` with canonical to the target |
| Internal links | Header tools menu (all tools by category), footer (popular tools, learn, project), breadcrumbs, per-tool related tools + related guides, guides link back to tools; "continue with" hand-off links between tools |
| Performance | Static HTML, per-route JS, self-hosted fonts with Latin preload; Lighthouse job in CI (non-blocking). Measured lab results (Lighthouse 13.6, local production build) are in TEST-REPORT.md: performance 99–100, CLS 0.000 |

Language coverage at the time of writing: vi, es, pt, ja — 23/23 tool pages, homepage and tools hub complete (25 indexable pages each); guides, formats, glossary, examples and trust pages English-only (67 pages)
and the built sitemap once translations land. Target: home, `/tools/` and all tool pages in en + vi/es/pt/ja;
guides, formats, glossary, examples and trust pages in English only.

## Home `/`

- **Intent:** navigational/exploratory — "free online subtitle tools", "edit/convert/sync subtitles in browser".
- **Audience:** video creators, editors, language learners, accessibility workers, people with a broken file.
- **Primary task:** pick the right tool quickly (search/filter by task), or open the editor.
- **Terminology:** subtitle editor, SRT, WebVTT/VTT, ASS, sync subtitles, convert subtitles, caption file.
- **Differentiation:** everything runs locally (no upload, no account, no watermark); honest loss warnings.
- **Links:** every tool category, editor, guides hub, formats, privacy. Languages: en + page locales when complete.

## Tools hub `/tools/`

- **Intent:** browse all subtitle tools by task. **Links:** all 23 tools grouped by category; guides.
  Languages: en + page locales when complete.

## Tools (one page each, `/<slug>/`)

Each tool page: H1 + intro, workspace, how-to steps, worked example, format notes, limitations, FAQ, related
tools (from `related`) and related guides (from `guides` in `routes.ts`). The differentiation column states the
intended angle from the tool specifications; Each was checked against the shipped tool during the final integration pass (headless smoke test of every tool with its sample); re-check after future changes before
quoting it in marketing copy.

| Slug | Search intent / primary task | Audience | Related terminology | Differentiation |
|---|---|---|---|---|
| subtitle-editor | Edit cue text and timing against a video | Creators, translators, captioners | online SRT editor, caption editor, edit subtitles with video, timeline | Local video preview (file never uploaded), undo/redo, projects saved in browser |
| subtitle-converter | Convert between any supported formats | Anyone with the "wrong" format | subtitle format converter, SRT/VTT/ASS/SBV/TTML, CSV/JSON export | Per-conversion loss report (what can't be represented) |
| srt-to-vtt | SRT → WebVTT for HTML5 players | Web developers, course creators | convert SRT to VTT, WebVTT for HTML5 video, `<track>` | Explains timestamp/comma differences, keeps line breaks |
| vtt-to-srt | WebVTT → SRT for editors/players | Editors, YouTube downloads | VTT to SRT, cue settings, styling loss | Warns when positioning/styling is dropped |
| srt-to-txt | Plain text from SRT | Writers, students, researchers | subtitles to text, transcript from SRT | Options for paragraphs vs lines |
| vtt-to-txt | Plain transcript from WebVTT | Same as above | VTT transcript, remove cue timing | Handles WebVTT voice tags and NOTE blocks |
| ass-to-srt | ASS/SSA → SRT | Anime/fansub viewers, editors | Advanced SubStation Alpha, override tags | Lists styling that cannot survive in SRT |
| srt-to-ass | SRT → styled ASS | Video editors, karaoke/fansub | ASS styles, fonts, positioning | Simple style presets, bilingual-friendly |
| sbv-to-srt | YouTube SBV → SRT | YouTube creators | SBV format, YouTube captions download | Clear format explanation |
| srt-to-sbv | SRT → SBV for YouTube | YouTube creators | upload captions to YouTube | Validates timing before export |
| ttml-to-srt | TTML/DFXP → SRT | Streaming/broadcast workflows | TTML, DFXP, XML captions | Local XML parsing, loss warnings |
| batch-subtitle-converter | Convert many files to ZIP | Course libraries, archives | bulk convert subtitles, ZIP | Local batch processing, per-file report |
| remove-timestamps | Strip numbers/timestamps, keep words | Writers, translators | clean transcript, remove time codes | Works on SRT/VTT/pasted text |
| merge-subtitles | Join files sequentially or on one timeline | Editors joining parts | combine subtitle files, offset merge | Offset handling for sequential parts |
| split-subtitles | Split one file by time/cue/count | Editors cutting video parts | split SRT, cut subtitles | Re-zeroes timing per part (option) |
| subtitle-sync | Shift all cues earlier/later | Viewers with out-of-sync subtitles | subtitles out of sync, delay subtitles, offset | Exact ms input, offset calculator |
| subtitle-drift-fixer | Fix gradually increasing desync (two-point) | Viewers, editors | subtitle drift, linear stretch, two reference points | Two-point linear correction; uncommon among free tools |
| subtitle-frame-rate-converter | Re-time between frame rates | Editors, PAL/NTSC conversions | 23.976 vs 25 fps, frame rate conversion | Common presets + explanation of when it applies |
| subtitle-repair | Fix numbering, timing, formatting errors | Anyone with a broken file | corrupted SRT, fix subtitle errors | Shows each fix before export |
| subtitle-encoding-fixer | Fix mojibake, save as UTF-8 | Vietnamese/CJK/Cyrillic users | garbled characters, encoding, UTF-8, Windows-1258 | Encoding detection with preview |
| bilingual-subtitles | Two languages in one file | Language learners, families | dual subtitles, bilingual SRT/ASS | Cue pairing review, ASS colour styling |
| subtitle-translator | Export text for translation, rebuild timed file | Translators | translate SRT, keep timing | No text sent to a server by default; optional on-device browser translation where supported |
| subtitle-quality-checker | Reading speed, line length, overlaps, gaps | Captioners, QA | CPS, characters per line, overlapping subtitles | Configurable limits, CSV report (formula-safe) |

## Guides `/guides/` + 25 guides `/guides/<slug>/`

- **Hub intent:** learn to solve a subtitle problem; lists all guides in reading order with summaries.
- **Guide intent:** problem/question queries ("how do I…"). Each guide links to the tool(s) that solve it and to
  related guides; tools link back (`guides` arrays in `routes.ts`). English only.
- **Differentiation:** step-by-step instructions grounded in how the tools actually behave, with limitations
  stated; no fabricated statistics.

| Guide slug | Intent | Primary tool(s) |
|---|---|---|
| fix-subtitles-too-early-or-late | Subtitles appear early/late by a constant amount | subtitle-sync |
| fix-subtitle-drift | Desync grows over time | subtitle-drift-fixer |
| convert-srt-to-webvtt | SRT → VTT for web video | srt-to-vtt |
| convert-webvtt-to-srt | VTT → SRT safely | vtt-to-srt |
| remove-timestamps-from-subtitles | Clean text from subtitles | remove-timestamps |
| edit-srt-files-online | Edit SRT without breaking it | subtitle-editor |
| merge-subtitle-files | Combine two files | merge-subtitles |
| split-subtitles-for-video-parts | Match subtitle parts to video parts | split-subtitles |
| repair-corrupted-subtitle-files | Broken/corrupted file | subtitle-repair |
| fix-vietnamese-subtitle-encoding | Garbled Vietnamese characters | subtitle-encoding-fixer |
| create-bilingual-subtitles | Two languages at once | bilingual-subtitles |
| subtitles-for-language-learning | Learning with subtitles | bilingual-subtitles, subtitle-translator |
| subtitle-reading-speed | CPS/reading speed norms | subtitle-quality-checker |
| avoid-overlapping-captions | Find/fix overlaps | subtitle-quality-checker, subtitle-repair |
| create-accessible-captions | SDH, WCAG captions | subtitle-quality-checker, subtitle-editor |
| srt-vs-webvtt-vs-ass | Choose a format | subtitle-converter |
| frame-rates-and-subtitle-sync | Frame-rate-caused desync | subtitle-frame-rate-converter |
| extract-transcript-from-subtitles | Transcript from captions | srt-to-txt, vtt-to-txt |
| add-subtitles-to-youtube | Upload captions to YouTube | srt-to-sbv, sbv-to-srt |
| use-subtitles-with-vlc | Load/sync subtitles in VLC | subtitle-sync |
| import-subtitles-into-capcut | SRT into CapCut | subtitle-converter |
| import-subtitles-into-premiere-pro | SRT into Premiere Pro | subtitle-converter |
| preserve-subtitle-formatting | Keep styling when converting | subtitle-converter |
| batch-convert-subtitle-files | Many files at once | batch-subtitle-converter |
| troubleshoot-unsupported-subtitle-formats | Identify unknown formats | subtitle-converter, ttml-to-srt |

Three guides replace V1 pages (301 from `/subtitle-delay.html`, `/srt-vtt-conversion.html`,
`/subtitle-errors.html`), preserving their accumulated signals.

## Formats `/formats/` + `/formats/{srt,webvtt,ass,sbv,ttml}/`

- **Intent:** reference — "SRT format specification", "WebVTT syntax", "ASS tags", "SBV format", "TTML".
- **Audience:** developers, technical editors. **Task:** understand structure, timestamps, limitations.
- **Differentiation:** concise, example-driven references linked to the converters that read/write each format.
- **Links:** each format ↔ its converters and the format comparison guide. English only.

## Glossary `/glossary/` and Examples `/examples/`

- **Glossary intent:** definitions (cue, CPS, drift, frame rate, SDH, encoding…); each term links to tools and
  guides. **Examples intent:** downloadable sample files for testing players/tools (`public/examples/`).
- English only. Both act as internal-link hubs.

## Trust pages `/about/`, `/contact/`, `/privacy/`, `/terms/`, `/accessibility/`, `/advertising/`, `/changelog/`

- **Intent:** trust/navigational (who runs this, how files are handled, how to report problems).
- Support people-first content signals (who/how/why) and AdSense site-readiness expectations; `/about/`,
  `/privacy/`, `/contact/` receive 301s from V1 URLs. English only. `/advertising/` states that ads are off.

## Non-indexed

`/404.html` and `/offline/` are `noindex` utility pages, excluded from the sitemap.
