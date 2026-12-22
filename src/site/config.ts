/**
 * Central site configuration. Build-time only (reads process.env).
 * To move to a custom domain, set SITE_URL at build time (see DEPLOYMENT.md).
 */
const envUrl = typeof process !== 'undefined' ? process.env.SITE_URL : undefined;

export const SITE = {
  name: 'Subtitle Studio',
  /** Canonical origin without trailing slash. */
  url: (envUrl || 'https://subtitle-studio-wwny.onrender.com').replace(/\/+$/, ''),
  repo: 'https://github.com/dungnguyenq237/subtitle-studio',
  issues: 'https://github.com/dungnguyenq237/subtitle-studio/issues',
  /** Verified maintainer profile already published on the v1 About page. */
  maintainerProfile: 'https://github.com/dungnguyenq237',
  themeColor: { light: '#FAFAF8', dark: '#111413' },
  /** Maximum single subtitle file size accepted by browser tools (bytes). */
  maxFileBytes: 10 * 1024 * 1024,
  /** Maximum combined batch size (bytes). */
  maxBatchBytes: 50 * 1024 * 1024
} as const;

export type SiteConfig = typeof SITE;
