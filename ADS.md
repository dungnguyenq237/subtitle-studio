# Advertising activation runbook

Ads are **off**. The site verifies ownership with a meta tag and identifies the seller with `ads.txt`; neither
requests ads. Approval and serving are decided solely by Google. Policy research and evidence:
ADSENSE-READINESS.md.

## V2 file locations

| What | Where |
|---|---|
| Single config source | `assets/ads-config.json` — `enabled:false`, `siteApproved:false`, `publisherId: ca-pub-4289587558749574`, `slotId:""` |
| Build-time validation + `ads.txt` line | `src/build/adsense.ts` (build fails if `enabled`/`siteApproved` is true or root `ads.txt` differs) |
| Verification meta (every page) | `src/build/layout.ts` → `<meta name="google-adsense-account" content="ca-pub-…">` |
| `ads.txt` | repo root `ads.txt`; the build writes `dist/ads.txt` from the config |
| Eligibility (fail-closed, pure) | `src/advertising/eligibility.ts` |
| Consent boundary (no CMP → `unknown`) | `src/advertising/consent.ts` |
| Language eligibility (page language, AdSense-supported list) | `src/advertising/languages.ts` |
| Slot rendering (returns `''` today) | `src/advertising/slots.ts` (`AD_INTEGRATION_READY = false`) |
| Local guard | `npm run check:adsense` → `scripts/check-adsense-local.ts` |
| Live check (after deploy) | `npm run check:adsense:live` → `scripts/check-adsense.mjs` |
| Service worker | `src/build/plugins/pwa.ts` never caches `ads.txt` or cross-origin requests |

## Before requesting review

1. Compare the seller ID in `ads.txt` with the publisher ID in the intended AdSense account. If changing it,
   update `assets/ads-config.json`, root `ads.txt` and the expected values in `scripts/check-adsense-local.ts`
   together (the build derives the meta tag and `dist/ads.txt` from the config).
2. Run `npm run check` (build + `check:adsense`). After deployment run `npm run check:adsense:live` to check
   HTTP and HTTPS `ads.txt`, the live verification tag and `robots.txt`. These checks cannot confirm Google's
   crawl or approval.
3. In AdSense, open Sites, select the site and use Check for updates if available. See the
   [Google ads.txt guide](https://support.google.com/adsense/answer/12171612).
4. Review the [Publisher Policies](https://support.google.com/adsense/answer/10502938) and
   [site readiness guidance](https://support.google.com/adsense/answer/7299563). Confirm corrections on the
   live site before requesting review. Seller authorization and site approval are separate.

## Required before activation

1. Obtain a display ad-unit ID and add an accessible, clearly labeled slot away from interactive controls. Keep
   Auto ads off in the AdSense dashboard so placement stays under our control. The only planned placement is
   `content-end` on content-rich, ad-eligible pages; never on 404/offline, tool workspaces or the editor.
2. Google must report this site Ready before real ad serving.
3. Configure a Google-certified CMP for applicable visitors (EEA, UK, Switzerland: IAB TCF; see
   [Google's CMP requirements](https://support.google.com/adsense/answer/13554116)) and implement
   `ConsentProvider` in `src/advertising/consent.ts` as an adapter over its supported API. Missing signals stay
   `unknown` (= no consent). Implement withdrawal/privacy-choice handling, including stopping future requests
   and removing the ad; test all applicable regions. A homemade banner or localStorage flag is not a substitute.
4. Update Privacy (`/privacy/`) and Advertising (`/advertising/`) to reflect the actual provider, cookies and
   consent choices. Set `siteApproved` only after approval. Remove the build activation guard in
   `src/build/adsense.ts` and set `AD_INTEGRATION_READY` only as part of this reviewed integration. Extend the
   CSP (DEPLOYMENT.md) for the ad and CMP origins in the same change. Reserve the slot before requesting
   inventory. Do not load ads on error pages or pass input text to the provider.
5. Test with provider-supported test methods: consent absent/denied/granted/withdrawn, no fill, blocked script,
   timeout, mobile layout, keyboard access and print/PDF. Never click live ads for testing.
6. Enable after those checks; keep the ability to disable through configuration. Tools must keep working when
   ads fail. No automatic refresh, forced clicks or rewarded gating is implemented.

## Deployment

The V2 build (`npm run build`, also run by `npm test` via `posttest`) generates every page, `sitemap.xml`,
`robots.txt` and `dist/ads.txt` after validating the config. `prepare-seo.js` is a shim that runs the same
build. Monetization targets the canonical host (`SITE_URL`, default the Render host). Custom-domain steps:
DEPLOYMENT.md.

## Measurement

No analytics are installed. Use AdSense reporting after activation; choose a privacy-reviewed analytics
implementation separately if funnel measurement is needed (GROWTH.md). Ad revenue and approval are not
guaranteed.
