# Growth plan

Subtitle Studio grows through organic search and word of mouth: people with a specific subtitle problem
(out of sync, wrong format, garbled characters) search for a fix, land on a tool or guide, solve it locally and
come back. No paid acquisition, no outreach has been performed, and no traffic data exists yet. Nothing here
is a forecast.

## Organic acquisition strategy

1. **One page per task.** Each tool targets one clearly described job (SEO-REPORT.md has intent, audience and
   terminology per page). Guides answer the question-shaped version of the same problem and link to the tool.
2. **Trust as the differentiator.** Local processing, no upload, no account, no watermark, honest loss
   warnings. Say it plainly on each tool and back it with the privacy page and open source.
3. **Depth over volume.** 25 guides written for people, not for keyword coverage; update rather than multiply.
   Avoid mass-produced or lightly edited AI text (Google's people-first guidance, RESEARCH.md).
4. **Localized pages only where complete.** vi/es/pt/ja tool pages, reviewed by native speakers when possible.
5. **Internal linking** between tools ("continue with"), tools ↔ guides, formats ↔ converters, glossary.
6. **Technical health** kept by CI: `check:seo`, `check:links`, performance budget (DEPLOYMENT.md, SEO.md).

## Page-level intent

See SEO-REPORT.md. Priority landing pages are the tools marked `popular` in `src/site/routes.ts` (editor,
converter, SRT↔VTT, batch converter, sync, drift fixer, repair, bilingual, quality checker) and their guides.

## First 30 days (measurement)

Search Console is the only measurement source unless the owner explicitly enables a privacy-reviewed analytics
tool (none is installed; `src/client/lib/analytics.ts` is a disabled boundary).

| Week | Action (owner) | Look at |
|---|---|---|
| 1 | Verify Search Console property, submit sitemap, configure 301s (DEPLOYMENT.md) | Sitemap read status; legacy URLs reported as redirects |
| 1–2 | URL Inspection on home, 3 tools, 3 guides | Indexed? Rendered HTML matches? Canonical chosen = declared? |
| 2–4 | Pages (indexing) report | "Crawled – currently not indexed", "Duplicate without user-selected canonical", soft 404s |
| 3–4 | Performance report | Queries per page, impressions, CTR, average position; hreflang locale pages appearing for local queries |
| 4 | Core Web Vitals report (needs field data volume) | LCP/INP/CLS status by URL group |

TODO(owner): record baseline numbers at day 30 here (no numbers exist yet).

## First 90 days (improvements)

- Rewrite titles/descriptions for pages with impressions but low CTR (keep them accurate to the page).
- Expand guides that rank on page 2 with missing steps, screenshots or examples users actually need.
- Fix pages Google declines to index (thin, duplicate-ish tool variants): merge, differentiate or `noindex`.
- Add native-reviewed translations for the locale with the best early signal.
- Watch GitHub issues and contact messages for unsupported formats and frequent failures; prioritize fixes.

## Conversion funnel

Landing (tool or guide) → load a file (drop/choose/paste/sample) → see result (preview, warnings) → download or
copy → return visit / next tool.

Without analytics none of these steps is measured. If the owner enables analytics later, it must be
privacy-reviewed, consent-aware where required, and must never send file content or names. Events are already
named in the disabled boundary (`AnalyticsEvent` in `src/client/lib/analytics.ts`): `tool_opened`,
`sample_loaded`, `conversion_started/completed/failed`, `output_downloaded`, `related_tool_opened`,
`editor_opened`, `batch_completed`, `guide_opened`, `language_changed`; attributes are allow-listed. Until then, qualitative signals: issues, contact messages, Search Console queries.

## Returning visitors

Favorites and recent tools are stored only in the visitor's browser (`localStorage`), so they **cannot be
measured** without analytics, by design. PWA install/offline use is likewise unmeasured. Search Console's
branded queries ("subtitle studio …") are a rough proxy for returning interest.

## Content priorities

1. Keep the popular tools' content accurate to shipped behaviour (examples, limitations, FAQ).
2. Problem guides with clear tool hand-offs (sync, drift, encoding, repair).
3. Format references and glossary as stable, linkable references.
4. Platform guides (YouTube, VLC, CapCut, Premiere Pro) — keep current when those products change.

## Referral communities (not contacted)

Places where people ask subtitle questions and where a genuinely helpful answer could mention a relevant tool
or guide, following each community's self-promotion rules: video-editing and filmmaking subreddits/forums,
language-learning communities, media-player and home-media forums, accessibility/captioning groups, and
open-source tool lists. Nothing has been posted; the owner decides whether and how to participate.
