# AdSense readiness

Status: **ads disabled** (`assets/ads-config.json`: `enabled:false`, `siteApproved:false`, `slotId:""`).
Publisher `ca-pub-4289587558749574`; `ads.txt` seller line present.

**Approval is determined solely by Google.** Nothing in this repository can guarantee approval, ad serving or
revenue. This document maps relevant policies to what the site implements, and lists what only the owner can do.

Policy pages were fetched and summarized on 2026-12-22. Google changes these pages; re-read them before
requesting review. Verification results for the final build: see TEST-REPORT.md.

## Policy → evidence

| Policy area | Source | Implementation evidence | Remaining uncertainty | Verification |
|---|---|---|---|---|
| Publisher Policies (content, behavioral, privacy) | https://support.google.com/adsense/answer/10502938 | Original tools and guides; no prohibited content categories. Privacy page discloses local processing and no ads/analytics today (`/privacy/`, `src/pages/trust.ts`). No ads near controls (none rendered). | Privacy page must be rewritten for the actual ad provider/CMP before activation. | see TEST-REPORT.md |
| Eligibility requirements | https://support.google.com/adsense/answer/9724 | Owner has HTML source access (this repo). Original content in `src/content/**`. | Account-holder eligibility (age, identity, payments) is owner-only. | owner |
| Site readiness: unique content, clear navigation | https://support.google.com/adsense/answer/7299563 | 23 tools, 25 guides, 5 format references, glossary, examples, trust pages; header/footer navigation and breadcrumbs (`src/build/layout.ts`). `check:seo` warns on thin pages (< ~150 words) and fails on duplicate titles/main text. `check:links` fails on broken internal links. | Whether Google considers tool pages "valuable inventory" is Google's judgement. AI-assisted drafting needs human review (see I18N.md, people-first content in RESEARCH.md). | see TEST-REPORT.md |
| Screens without publisher content / valuable inventory | https://support.google.com/publisherpolicies/answer/11112688 | Slot rendering is fail-closed and limited to `content-end` on pages marked `adEligible` (`src/advertising/slots.ts`, `eligibility.ts`). Never on 404/offline/editor/workspaces. `check:adsense` fails on any rendered ad placeholder. | Exact pages to mark ad-eligible should be reviewed when activating. | see TEST-REPORT.md |
| Supported languages | https://support.google.com/adsense/answer/9727 | Eligibility evaluates the static page language (en, vi, es, pt, ja are all on Google's list); runtime interface languages never make a page eligible (`src/advertising/languages.ts`). | List changes over time; re-verify before activation. | unit tests (`tests/unit/advertising/`) |
| ads.txt | https://support.google.com/adsense/answer/12171612 | Root and `dist/ads.txt`: `google.com, pub-4289587558749574, DIRECT, f08c47fec0942fa0`. Build validates; `check:adsense` checks both; SW never caches it; live check verifies HTTP/HTTPS + `text/plain`. | Google's crawler status ("Authorized") only visible in AdSense. | `npm run check:adsense:live` after deploy |
| Site not ready / review process | https://support.google.com/adsense/answer/12176698 | Verification meta on every page; site is crawlable (`robots.txt` allows all, sitemap). | Review takes days to weeks per Google. | owner |
| EU user consent (EEA/UK/CH) | https://www.google.com/about/company/user-consent-policy/ and https://support.google.com/adsense/answer/13554116 | No ads, no cookies for ads, no CMP today. `src/advertising/consent.ts` resolves `unknown` (no consent) without a certified CMP adapter; a local flag is never consent. | CMP choice, configuration and regional coverage (incl. US state privacy laws) are owner decisions. | owner |

## Local guards (run in CI)

- `npm run check:adsense` (`scripts/check-adsense-local.ts`): config disabled/unapproved/empty slot, publisher
  format, exact `ads.txt` (root + dist), verification meta (homepage required), no `adsbygoogle.js`,
  `pagead2.googlesyndication.com`, `<ins class="adsbygoogle">`, `data-ad-*` or empty ad placeholders on any
  page, robots.txt does not hide the site or `ads.txt`, service worker does not precache `ads.txt` or reference
  cross-origin URLs.
- Build guard (`src/build/adsense.ts`): build fails if ads are enabled or `ads.txt` drifts.

## Owner-only steps

1. Confirm the AdSense account and publisher ID match `ads.txt`.
2. Deploy, run `npm run check:adsense:live`, then in AdSense → Sites → Check for updates / request review.
3. Search Console: verify the property and submit the sitemap (DEPLOYMENT.md).
4. When approved: choose and configure a Google-certified CMP; create a display ad unit; follow ADS.md
   "Required before activation" (code changes, privacy page, CSP, tests).
5. Keep Auto ads off.

TODO(owner): record review submission date and outcome here.
