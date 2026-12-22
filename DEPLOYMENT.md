# Deployment

Subtitle Studio V2 is a fully static site. `npm run build` writes everything to `dist/`; there is no server
runtime, database or environment secret. Production: Render static site at
https://subtitle-studio-wwny.onrender.com (canonical origin in `src/site/config.ts`).

## Requirements

| Item | Value |
|---|---|
| Node.js | `>=20.12` (`package.json` engines). CI uses Node 22. |
| Install | `npm ci` (lockfile-exact; dev dependencies are needed to build) |
| Build | `npm run build` (strict: fails if any page links to a page that was not generated) |
| Publish directory | `dist` |
| Git history | Optional. Sitemap `<lastmod>` comes from `git log`; without history it falls back to the build date. Use a full clone where possible. |

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `SITE_URL` | `https://subtitle-studio-wwny.onrender.com` | Canonical origin for canonical/hreflang/OG URLs, sitemap and robots.txt. No trailing slash. |
| `OUT_DIR` | `dist` | Build output directory (use a scratch dir such as `.build-tmp/x` while iterating). |
| `SKIP_ROOT_MIRROR` | unset | Set to skip mirroring `dist/index.html` to the repo-root `index.html`. |
| `DIST` | `dist` | Directory read by `check:seo`, `check:links`, `check:adsense`. |

## Local preview

```sh
npm ci
npm run build && npm run preview   # http://127.0.0.1:4173 (scripts/serve.mjs: clean URLs, 404.html, cache headers)
```

Full local gate (same as CI): `npm run check`.

## Render configuration

Recommended settings (Render dashboard → the static site → Settings):

| Setting | Value |
|---|---|
| Build Command | `npm ci && npm run build` (plus the stub-removal step under [Redirects](#redirects-render--redirectsrewrites-tab) so 301s apply) |
| Publish Directory | `dist` |
| Node version | Set `NODE_VERSION=22` (or rely on `engines`) |
| Environment | `SITE_URL` only if the canonical origin changes |

**Compatibility with the existing production command.** The current production build runs `npm test` and then
copies root files into `dist/`. That keeps working:

- `npm test` now runs the legacy `node:test` suite plus Vitest, and the `posttest` hook runs the full strict
  V2 build into `dist/`.
- The build mirrors `dist/index.html` to the repo-root `index.html`, so a later "copy root `index.html` into
  `dist/`" step republishes the V2 homepage rather than the V1 page.
- `prepare-seo.js` is now a shim that runs the same V2 build.
- **Caveat:** if the legacy command also copies the V1 root HTML files (`about.html`, `guide.html`,
  `privacy.html`, …) into `dist/`, those V1 pages are served at the legacy URLs instead of redirecting,
  because Render never applies a redirect rule when a file exists at the path (see below). Switch to the
  recommended command. TODO(owner): confirm the exact current Render build command.

`render.yaml.example` contains an equivalent Blueprint (headers + redirects). It is an example only and is not
read by Render unless renamed to `render.yaml` and connected as a Blueprint.

### Redirects (Render → Redirects/Rewrites tab)

Configure each as a **301 Redirect** (Render redirects are 301). Source: `LEGACY_REDIRECTS` in
`src/site/routes.ts`.

**Important:** Render "does not apply redirect or rewrite rules to a path if a resource exists at that path"
([Render docs](https://render.com/docs/redirects-rewrites)). The build writes `noindex` meta-refresh stubs at
these exact paths (fallback for hosts without redirect rules), so on Render the 301 rules only take effect if
the stubs are removed from the published output. Until the build gains an option to skip the stubs
(TODO(build owner): e.g. a `SKIP_LEGACY_STUBS` env flag in `src/build/build.ts`), use this Build Command:

```sh
npm ci && npm run build && rm -f dist/guide.html dist/about.html dist/privacy.html dist/contact.html dist/subtitle-delay.html dist/srt-vtt-conversion.html dist/subtitle-errors.html
```

Without that step the stubs still work (canonical to the new URL, `noindex`, immediate refresh), but return
200 instead of 301.

| Source | Destination |
|---|---|
| `/guide.html` | `/guides/` |
| `/about.html` | `/about/` |
| `/privacy.html` | `/privacy/` |
| `/contact.html` | `/contact/` |
| `/subtitle-delay.html` | `/guides/fix-subtitles-too-early-or-late/` |
| `/srt-vtt-conversion.html` | `/guides/convert-srt-to-webvtt/` |
| `/subtitle-errors.html` | `/guides/repair-corrupted-subtitle-files/` |

Unmatched paths: the build writes a branded, `noindex` `dist/404.html`. TODO(owner): verify after deploy that
Render serves it with status 404 for an unknown path (Render's static-site docs do not describe this; check
with `curl -I https://<host>/does-not-exist`). Do **not** add a catch-all rewrite to `/index.html` (that would
turn every missing URL into a soft 404).

### Security and cache headers (Render → Headers tab)

Apply to path `/*` unless noted. Print the current values with `npx tsx scripts/lib/csp.ts`.

| Header | Value |
|---|---|
| `Content-Security-Policy` | see below |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |

Content-Security-Policy (one line):

```
default-src 'self'; script-src 'self' 'sha256-ZMWW1HFdMSR3mMM9pdq1gP50f+Etjs30Fxe4au+Kvo0='; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
```

- The hash allows the only inline script, `INLINE_HEAD_SCRIPT` in `src/build/layout.ts` (theme bootstrap
  before first paint). It was computed with SHA-256 over the exact exported string. **If that string changes,
  the hash changes**: rerun `npx tsx scripts/lib/csp.ts` and update the header. `npm run check:seo` fails
  (`csp-inline-script`) if any page contains a different executable inline script, and warns on inline
  `style` attributes or `<style>` elements, which this policy would block.
- JSON data blocks (`application/ld+json`, `application/json`) are not executed and are not affected.
- Roll out as `Content-Security-Policy-Report-Only` first, browse every tool (file load, video preview with
  blob URLs, workers, download, offline page) and check the console, then switch to enforcing.
- A future AdSense + CMP integration (see ADS.md) requires a reviewed extension of `script-src`,
  `connect-src`, `img-src`, `frame-src` and possibly `style-src`. Do not loosen the policy before that review.

Cache headers:

| Path | `Cache-Control` | Notes |
|---|---|---|
| `/_app/*` | `public, max-age=31536000, immutable` | Content-hashed JS/CSS/fonts |
| `/*` (HTML) | `no-cache` | Revalidate pages on every navigation |
| `/sw.js` | `no-cache` | Service worker updates must be seen promptly |
| `/ads.txt` | `public, max-age=3600` | Must be `text/plain` (Render infers it from the extension) |

TODO(owner): after adding overlapping rules (`/*` and `/_app/*`), confirm with
`curl -I https://<host>/_app/<file>` that hashed assets carry only the immutable value. If Render combines
both values, scope the `no-cache` rule to HTML paths instead of `/*`.

## Custom domain migration (owner steps)

1. Choose the domain; the owner configures DNS at the registrar (CNAME/ALIAS per Render's instructions).
2. Render → Settings → Custom Domains → add the domain; wait for certificate issuance.
3. Set `SITE_URL=https://<new-domain>` in Render's environment and redeploy. Canonicals, hreflang, OG
   URLs, sitemap and robots.txt switch to the new origin. Run `npm run check:seo` on a local build with the
   same `SITE_URL` first.
4. Redirect the old `onrender.com` host to the new domain if Render supports it for the plan; otherwise keep
   canonicals pointing at the new domain.
5. Search Console: verify the new domain property, submit `https://<new-domain>/sitemap.xml`, and use
   Change of Address from the old property where eligible.
6. AdSense: add the new site under Sites, keep `ads.txt` identical on the new root, and request review for the
   new domain. Update `scripts/check-adsense.mjs` (`origin`) for the live check.
7. Re-add the legacy 301 rules and headers if they are configured per service.

## Post-deploy verification

```sh
npm run check:adsense:live     # HTTPS + HTTP ads.txt (text/plain, exact match), verification meta, robots.txt
```

Then manually: open `/`, a converter (e.g. `/srt-to-vtt/`) and `/subtitle-editor/`; load a sample file;
download a result; confirm the legacy URLs return 301; confirm `/sitemap.xml` and `/robots.txt`; submit the
sitemap in Search Console. TODO(owner): record the first production verification in TEST-REPORT.md.

## Rollback

Render → the static site → Events/Deploys → choose the previous successful deploy → **Rollback**. Alternatively
redeploy `main` (Manual Deploy → select commit). The V2 work lives on `feat/subtitle-studio-v2`; production
changes only when that branch is merged or Render is pointed at it.
