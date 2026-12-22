/**
 * Recommended security headers for the static host. The only inline script is INLINE_HEAD_SCRIPT
 * (theme bootstrap), allowed by its SHA-256 hash. JSON data blocks (ld+json, application/json) are not
 * executed and are not subject to script-src.
 * Print the current values: npx tsx scripts/lib/csp.ts
 */
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { INLINE_HEAD_SCRIPT } from '../../src/build/layout';

export { INLINE_HEAD_SCRIPT };

export function sha256Source(script: string): string {
  return `'sha256-${createHash('sha256').update(script, 'utf8').digest('base64')}'`;
}

export const INLINE_SCRIPT_HASH = sha256Source(INLINE_HEAD_SCRIPT);

export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' ${INLINE_SCRIPT_HASH}`,
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'"
].join('; ');

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin'
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`INLINE_HEAD_SCRIPT hash: ${INLINE_SCRIPT_HASH}\n`);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) console.log(`${name}: ${value}`);
}
