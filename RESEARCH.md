# Research notes

Sources were fetched and summarized on **2026-12-22** unless marked *unverified* (from general knowledge, not
re-checked in this session). Summaries are paraphrased; re-read the sources before relying on them.

## Advertising (AdSense)

| Topic | Source | Findings |
|---|---|---|
| Publisher Policies | https://support.google.com/adsense/answer/10502938 | Content policies (no illegal, infringing, hateful, harmful, deceptive or sexually explicit content); behavioral policies (ads must not disrupt navigation/content; no ads on empty, under-construction or low-value screens; accurate information; ads.txt authorized seller); privacy (privacy policy disclosing cookies/third-party ad serving; no PII to Google; consent for precise location). |
| Eligibility | https://support.google.com/adsense/answer/9724 | Original, high-quality content; follow program policies; access to HTML source; account holder 18+ (or guardian). |
| Site readiness | https://support.google.com/adsense/answer/7299563 | Unique, relevant content; easy-to-use layout and working navigation; original material; no scraped/copyrighted content. |
| Site not ready / review | https://support.google.com/adsense/answer/12176698 | Common causes: missing verification code, unreachable site (robots/login/SSL), insufficient content or poor UX, policy issues. Request review after fixes; reviews can take days to 2–4 weeks. (This URL covers "not ready", not consent.) |
| Screens without publisher content | https://support.google.com/publisherpolicies/answer/11112688 | No Google-served ads on screens without publisher content, low-value or under-construction screens, alert/navigation/behavioral screens; examples include dead-end/error pages and auto-generated content without curation. The page does not mention the Better Ads Standards. |
| Supported languages | https://support.google.com/adsense/answer/9727 | 50 supported languages incl. English, Vietnamese, Spanish (European and Latin American), Portuguese, Japanese. Regional varieties not named (e.g. Cantonese, Egyptian Arabic) are treated as not eligible in `src/advertising/languages.ts`. |
| ads.txt | https://support.google.com/adsense/answer/12171612 | Optional but recommended; root-level plain text file with the publisher line per IAB format; changes can take days to a month to be seen; "Check for updates" in Sites. |
| EU user consent | https://www.google.com/about/company/user-consent-policy/ | Legally valid consent for cookies/local storage where required and for ad personalization for EEA, UK and Switzerland users; keep records; revocation instructions; identify parties. |
| Certified CMP requirement | https://support.google.com/adsense/answer/13554116 | Google-certified CMP integrated with IAB TCF required to serve personalized ads in EEA/UK (from 16 Jan 2024) and Switzerland (from 31 Jul 2024); non-certified traffic limited to non-personalized/limited ads. |

## Search

| Topic | Source | Findings |
|---|---|---|
| Search Essentials | https://developers.google.com/search/docs/essentials | Technical requirements, spam policies, key best practices (helpful content, words people search for in prominent places, crawlable links, structured data guidance). No guarantee of crawling/indexing/serving. |
| People-first content | https://developers.google.com/search/docs/fundamentals/creating-helpful-content | Who/How/Why: make authorship clear, explain how content was produced (including automation/AI where expected), create primarily for people. Trust is the most important part of E-E-A-T. Mass AI content without oversight shows little effort; using automation to manipulate rankings violates spam policies. → We label translations as AI-drafted, keep guides task-specific and tied to working tools. |
| Localized versions / hreflang | https://developers.google.com/search/docs/specialty/international/localized-versions | Each version lists all versions including itself; links must be reciprocal or may be ignored; fully qualified URLs; optional `x-default`; ISO 639-1 (+ optional region); HTML, HTTP header or sitemap methods are equivalent. → implemented in head + sitemap, verified by `check:seo`. |
| Structured data intro | https://developers.google.com/search/docs/appearance/structured-data/intro-structured-data | JSON-LD recommended; rich results not guaranteed; markup must describe visible content. |
| FAQ rich results | https://developers.google.com/search/docs/appearance/structured-data/faqpage (now redirects to Search Central "Latest documentation updates") | Deprecation notice added May 2026; FAQ rich results no longer shown in Google Search from 7 May 2026; documentation removed June 2026. Earlier (Aug 2023) FAQ rich results had been limited to well-known government/health sites (*unverified in this session*). → We do not rely on FAQPage markup for search appearance. |
| Core Web Vitals | https://web.dev/articles/vitals | "Good" at the 75th percentile: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1. Our CI Lighthouse budget is stricter (score ≥ 95, CLS ≤ 0.02, lab data). |

## Accessibility and media standards

| Topic | Source | Findings |
|---|---|---|
| WCAG 2.2 | https://www.w3.org/TR/WCAG22/ | W3C Recommendation (dated 12 Dec 2024 in the fetched version). New criteria: 2.4.11 Focus Not Obscured (Min, AA), 2.4.12 (Enhanced, AAA), 2.4.13 Focus Appearance (AAA), 2.5.7 Dragging Movements (AA), 2.5.8 Target Size (Min, AA), 3.2.6 Consistent Help (A), 3.3.7 Redundant Entry (A), 3.3.8/3.3.9 Accessible Authentication (AA/AAA). Relevant to us: timeline dragging needs non-drag alternatives (2.5.7); 24×24 px targets (2.5.8); sticky header must not hide focus (2.4.11). |
| WebVTT | https://www.w3.org/TR/webvtt1/ | Candidate Recommendation Draft (20 May 2026 in the fetched version). `WEBVTT` header (optional BOM), UTF-8, `text/vtt`; timestamps `[hh:]mm:ss.ttt` (hours required when non-zero); cue settings (vertical, line, position, size, align, region); `NOTE`, `STYLE` (before first cue), `REGION` blocks; cue text must not contain `-->`; start times must not decrease. |
| TextTrack / HTMLMediaElement | https://developer.mozilla.org/en-US/docs/Web/API/TextTrack | `addTextTrack()` / `textTracks`; `TextTrack.mode`, `cues`, `activeCues`, `addCue(new VTTCue(...))`, `removeCue`, `cuechange` event. Used for editor preview without uploading video (blob URL). |
| Browser file limits | MDN File API / Blob (*unverified in this session*) | No fixed spec limit on `File`/`Blob` size; practical limits are device memory and per-browser caps. `FileReader`/`file.text()` load the whole file into memory → we cap subtitle files at 10 MB and batches at 50 MB (`src/site/config.ts`); video preview uses `URL.createObjectURL` (no full read). IndexedDB quota is per-origin and browser-dependent; writes can fail (handled as non-blocking). |
| Chrome Translator API | https://developer.chrome.com/docs/ai/translator-api | On-device translation; desktop Chrome 138+ (Windows, macOS, Linux, ChromeOS), Android on eligible devices from Chrome 161; not in Web Workers; language packs downloaded on demand (`Translator.availability()` → `downloadable`), `Translator.create()`, `translate()`, `translateStreaming()`, input quota; `'Translator' in self` feature detection. → Optional, progressive enhancement for the subtitle translator; text stays on device; must always fall back to export/import workflow. |

## Competitor review (feature level)

Summaries of publicly visible feature lists, paraphrased; no text copied. Fetched 2026-12-22 where noted.

| Product | Observed features | Processing / constraints |
|---|---|---|
| Subtitle Tools (subtitletools.com, fetched) | Converters (SRT, WebVTT, SUP, SUB/IDX, MKS, text, PDF), timing shift and auto-sync, cleaner, UTF-8 conversion, merger, extraction from video, LRC editor, AI translation, colour/position changers; premium plan and API | Page shows "files uploaded" counters → server-side upload model |
| VEED subtitle editor (veed.io, fetched) | Inline text/timing editing with timeline, auto-subtitles, styling/animated captions, translation to many languages, burned-in export, SRT/VTT/TXT download, API | Account-based video platform; free exports watermarked; subtitle-download plan requirement unclear on the page |
| EditingTools.io subtitles (fetched) | Broad format conversion (incl. NLE timelines/spreadsheets), cleanup, overlap/duration/gap fixes, shift, frame-rate change (experimental), shot-change alignment, broadcaster/Netflix guideline checks, PRO bulk/encryption, API, desktop apps | Online tool appears server-side (credits/API — inference); offline desktop apps exist |
| GoTranscript subtitle converter (fetched) | Upload → choose output → download; ~19 output formats incl. SCC, STL, SAMI, DFXP, DOCX/PDF/XLSX | Upload-based; limits not stated |
| Happy Scribe subtitle tools | Fetch blocked (HTTP 403). From general knowledge (*unverified*): transcription/subtitling SaaS with free converters and editors, account-based | Server-side |

### Opportunities we act on

- **Local processing, no uploads, no account, no watermark** — most comparable tools are upload/account based.
- **Honest loss warnings** on every conversion (what styling/positioning cannot be represented).
- **Two-point drift fixer** and frame-rate converter with explanations, not just a constant shift.
- **Bilingual subtitle builder** with cue-pairing review — aimed at language learners.
- **Editor with local video preview** (blob URL + TextTrack), undo/redo, projects stored in the browser.
- **Quality checker** with configurable reading-speed/line-length limits and formula-safe CSV.
- **Encoding fixer** for Vietnamese and other non-Latin scripts; localized pages in vi/es/pt/ja.
- **Optional on-device translation** (Chrome Translator API) instead of sending text to a server.
- Gaps we do not fill (by design or for now): automatic transcription, burned-in video export, image-based
  subtitle OCR (SUP/IDX), broadcaster guideline presets.
