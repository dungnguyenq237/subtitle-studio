# Security

Subtitle Studio is a static site. All subtitle processing runs in the visitor's browser; there is no backend,
account system, database or upload endpoint. This document summarizes the threat model, the controls in the
code, and the HTTP headers the host should send.

## Reporting a vulnerability

Please report security issues privately via GitHub's **Report a vulnerability** (Security → Advisories) on
https://github.com/dungnguyenq237/subtitle-studio, or open an issue without exploit details and ask for a
private channel. Include the affected URL/tool, browser, steps and a minimal sample file. There is no bug
bounty. We aim to acknowledge reports within a few days; this is a volunteer-maintained project.

## Threat model

| Threat | Where | Controls |
|---|---|---|
| Malicious subtitle text (HTML/script injection) | Every tool, editor, previews | Imported text is untrusted. Client code renders with `textContent` / DOM builders only; ESLint forbids `innerHTML`/`outerHTML` assignment and `insertAdjacentHTML` in `src/client/**` and `src/workers/**` (`eslint.config.js`). Build-time templates escape interpolations (`src/build/html.ts`). |
| Hostile XML (TTML/DFXP) | TTML parsing | Hand-written XML reader in `src/core/formats/xml.ts`: DOCTYPE is skipped, external entities are never resolved, only the five predefined entities and numeric references are decoded, nesting depth is limited; cue text is rendered with `textContent` only. Parsing is capped at 200,000 cues (`SubtitleError('too-many-cues')`). |
| CSV/spreadsheet formula injection | CSV exports (e.g. quality checker report) | Engine contract `csvCell()` (`src/core/index.ts`) prefixes cells starting with `=`, `+`, `-`, `@`, tab or CR with `'` and quotes them; the quality checker uses it for every cell. Any new CSV writer must use `csvCell()`. |
| Dangerous or misleading filenames | Downloads, ZIP output | Output names go through the engine contract `safeFilename()` (`src/core/index.ts`), which must strip path separators/control characters; downloads use `Blob` + `download` attribute, never navigation to user data. |
| Oversized or binary input (DoS) | File loading | Size limits in `src/site/config.ts` (10 MB per file, 50 MB per batch); heavy work runs in Web Workers so the page stays responsive. |
| Tampered project imports | Editor IndexedDB projects / JSON import | `src/client/editor/backup.ts` validates imports strictly (25 MB / 20,000 cue caps, field types and sizes, regenerated cue ids) and rejects invalid files with a specific reason instead of partially applying them. |
| Third-party script compromise | All pages | No third-party scripts, fonts, analytics or ads are loaded. Fonts are self-hosted. CSP below enforces `'self'`. `npm run check:adsense` fails if any page loads ad scripts. |
| Data exfiltration | All pages | No network request carries user data. `connect-src 'self'`. Share links contain tool URLs only, never subtitle content. |
| Service worker cache poisoning / stale assets | `sw.js` | Same-origin GETs only; never caches cross-origin requests, `ads.txt`, `robots.txt`, `sitemap.xml` or `sw.js`; versioned caches (see `src/build/plugins/pwa.ts`). |
| Clickjacking | All pages | `frame-ancestors 'none'` (CSP) and `Cross-Origin-Opener-Policy: same-origin`. |
| Supply chain | Build | Small dependency surface (one runtime dependency, `fflate`); `npm ci` with a lockfile; CI runs on every push/PR. |

Out of scope: the visitor's own device/browser security, browser-extension behaviour, and content that users
choose to publish after exporting.

## Recommended HTTP headers

Configure on the host (Render → Headers). Full table, cache rules and rollout advice: DEPLOYMENT.md.
Current values: `npx tsx scripts/lib/csp.ts`.

```
Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-ZMWW1HFdMSR3mMM9pdq1gP50f+Etjs30Fxe4au+Kvo0='; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Cross-Origin-Opener-Policy: same-origin
```

- The `sha256-…` source allows exactly `INLINE_HEAD_SCRIPT` (`src/build/layout.ts`). `npm run check:seo`
  fails if a page contains any other executable inline script or inline event handler.
- `blob:` in `media-src`/`img-src`/`worker-src` supports local video preview, generated images and workers.
- Any future advertising integration (AdSense + certified CMP) needs a separately reviewed CSP extension;
  see ADS.md and ADSENSE-READINESS.md.

## Policy for contributors

- Never assign imported or user-provided text to `innerHTML`; use `textContent` or the `el()` helper.
- Never add third-party scripts, iframes, fonts or beacons without a documented review (privacy page, CSP).
- Never send subtitle content, filenames or media over the network.
- Keep `assets/ads-config.json` `enabled=false`; activation follows the ADS.md runbook only.
