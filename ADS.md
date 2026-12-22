# Advertising activation runbook

Ads are off. The homepage verifies ownership with a meta tag. The root ads.txt identifies the seller. Neither mechanism requests ads.

## Before requesting review

1. Compare the seller ID in ads.txt with the publisher ID in the intended AdSense account. If changing it, update assets/ads-config.json and the homepage verification tag together.
2. Run `npm test` to validate the seller record and build dist/ads.txt. After deployment run `node scripts/check-adsense.mjs` to check both HTTP and HTTPS, the live verification tag and robots.txt. These checks cannot confirm Google's crawl or approval.
3. In AdSense, open Sites, select subtitle-studio-wwny.onrender.com and use Check for updates if available. See the [Google ads.txt guide](https://support.google.com/adsense/answer/12171612).
4. Review the site's specific policy details and [site readiness guidance](https://support.google.com/adsense/answer/7299563). Confirm corrections on the live site before requesting review. Seller authorization and site approval are separate.

## Required before activation

1. Obtain a display ad-unit ID and add an accessible, clearly labeled slot away from interactive controls. Keep Auto ads off in the AdSense dashboard so placement stays under our control.
2. Google must report this site Ready before real ad serving.
3. Configure a Google-certified CMP for applicable visitors and implement its supported API adapter. `mountAd` defaults to no consent and must not be invoked with a hardcoded true. Implement withdrawal/privacy-choice handling, including stopping future requests and removing the ad; test all applicable regions. A homemade banner or localStorage flag is not a substitute for a CMP.
4. Update Privacy to reflect the actual provider, cookies and consent choices. Set siteApproved only after approval. Remove the deliberate build activation guard only as part of this reviewed integration and import the loader on the homepage after an affirmative consent signal. Reserve the slot before requesting inventory. Do not load ads on error pages or pass input text to the provider.
5. Test with provider-supported test methods: consent absent/denied/granted/withdrawn, no fill, blocked script, timeout, mobile layout, keyboard access and print/PDF. Never click live ads for testing.
6. Enable after those checks; leave the ability to disable through configuration. The tool must continue to work when ads fail. No automatic refresh, forced clicks or rewarded gating is implemented.

## Deployment

Render currently runs npm test (including posttest) then copies the app and assets to dist. prepare-seo.js copies the informational pages and sitemap, and generates ads.txt only when a valid publisher ID exists. GitHub Pages serves tracked root files, including the same ads.txt. Monetization targets the canonical Render host.

## Measurement

No analytics are installed. Use AdSense reporting after activation; choose a privacy-reviewed analytics implementation separately if funnel measurement is needed. Ad revenue and approval are not guaranteed.
