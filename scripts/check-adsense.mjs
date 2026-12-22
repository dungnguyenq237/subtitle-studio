import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const origin = 'https://subtitle-studio-wwny.onrender.com';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const { publisherId } = JSON.parse(read('assets/ads-config.json'));

async function check(url, type) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200, url);
  assert.equal(response.url, url.replace(/^http:/, 'https:'), url);
  assert.equal(response.headers.get('content-type')?.split(';')[0], type, url);
  console.log(response.status, type, url);
  return response.text();
}

for (const protocol of ['https:', 'http:']) {
  const url = origin.replace('https:', protocol) + '/ads.txt';
  assert.equal((await check(url, 'text/plain')).trimEnd(), read('ads.txt').trimEnd());
}
const html = await check(origin + '/', 'text/html');
assert.ok(html.includes(`<meta name="google-adsense-account" content="${publisherId}">`),
  'Live publisher verification differs from configuration');
const robots = await check(origin + '/robots.txt', 'text/plain');
assert.equal(robots.replaceAll('\r', '').trim(), read('robots.txt').replaceAll('\r', '').trim());
