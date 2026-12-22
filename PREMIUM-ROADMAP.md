# Premium roadmap (exploratory)

Status: **not planned for implementation**. Everything here is a hypothesis to validate. The current product
has no backend, accounts, payments or AI services.

## Boundary: what stays free

All current tools stay free, local and account-free: conversion, sync, drift fixing, frame-rate conversion,
repair, encoding fixes, merge/split, bilingual subtitles, translation export/import, quality checks, the editor
with local video, batch conversion, offline/PWA use. A premium tier must never degrade, gate or watermark these.

Potential premium value is limited to things that genuinely need a server or cost money to run:

| Candidate | Why it needs a backend | Notes |
|---|---|---|
| AI transcription (audio/video → subtitles) | GPU/ASR inference | Biggest cost driver; media leaves the device (explicit opt-in only) |
| AI translation with context/glossaries | LLM/MT API | On-device Chrome Translator API remains the free path where supported |
| Cloud project sync / sharing / review links | Storage + auth | Optional; local projects remain default |
| Team workspaces, glossaries, style guides | Auth, storage, roles | Later stage |
| API for batch conversion | Compute + abuse control | The engine is pure TS and could run server-side |

## Backend requirements

- **Auth:** email magic link or OAuth (Google/GitHub) via a managed provider; no passwords stored by us.
- **Storage:** object storage for media/projects with short default retention and user-initiated deletion;
  encrypted at rest; per-user prefixes; signed URLs.
- **Queue/workers:** job queue for transcription/translation (long-running), idempotent jobs, retries, per-user
  concurrency limits, cancellation, status polling or server-sent events.
- **Metering:** usage records per job (minutes of audio, characters translated) feeding quotas and billing.

## Privacy considerations

- Local processing remains the default and the free tier never uploads anything.
- Any upload is explicit, per job, with a clear statement of where data goes, retention period and
  sub-processors (ASR/LLM vendor). Prefer vendors with no-training, zero/short retention terms.
- Data processing agreement, privacy-policy update, regional data handling (GDPR, UK GDPR, US state laws),
  deletion on request, minimal logging (no subtitle text or media in logs).
- Separate the marketing site (static, no cookies) from the app domain if auth cookies are introduced.

## Infrastructure cost drivers (estimates to validate)

Order-of-magnitude ranges only; **validate against current vendor pricing before any decision**.

| Driver | Shape | Rough order of magnitude (estimate) |
|---|---|---|
| ASR transcription | Per audio minute | ~$0.002–$0.02 per minute depending on vendor/self-hosting |
| LLM/MT translation | Per character/token | ~$1–$20 per million characters depending on model |
| Object storage + egress | Per GB-month + per GB out | Low single-digit $ per 100 GB-month; egress can dominate for media |
| Queue/workers/DB | Mostly fixed monthly | Tens of $/month at small scale on managed platforms |
| Auth provider | Per monthly active user beyond free tier | Free → low $ at small scale |
| Payments | % + fixed fee per transaction | Typically a few % per transaction (+ VAT handling for MoR) |

Static hosting of the free site stays near-zero cost.

## Authentication & API security

- API keys for ASR/LLM vendors live **server-side only** (secret manager), never in client bundles.
- Short-lived session tokens, CSRF protection for cookie sessions, strict CORS, rate limiting per user/IP,
  input size limits, file-type validation, malware-safe handling (no execution of uploaded content).
- Signed, expiring URLs for media; least-privilege service roles; audit logs for billing events.

## Payments

- **Stripe:** flexible (subscriptions, metered billing), but we are the seller of record → VAT/GST registration
  and filing obligations depending on customer location (Stripe Tax can calculate; filing remains ours).
- **Paddle (or another merchant of record):** handles global sales tax/VAT as the seller of record; higher fees,
  less flexibility.
- Considerations: EU VAT on digital services (OSS), refunds, invoices for businesses, Vietnamese tax obligations
  for the owner, currency display. Legal/tax advice required before launch.

## Pricing (hypothesis only)

- Free: everything local (unchanged).
- Pay-as-you-go credits for transcription/translation (e.g. per audio minute), no subscription required.
- Optional low monthly plan bundling credits + cloud projects for frequent users.

Validate willingness to pay first (e.g. a waitlist question on the transcription guide) before building.

## Suggested sequence

1. Validate demand: track (with consent-aware analytics, if enabled) or ask users which server features they
   would pay for; review support requests.
2. Prototype on-device options first (Chrome built-in AI APIs where available) — no backend needed.
3. Minimal backend: auth + one metered job type (transcription) + credits via a merchant of record.
4. Privacy review, DPA, policy updates, security review, abuse controls.
5. Cloud projects/sharing; then team features and API.
