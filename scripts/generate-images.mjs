#!/usr/bin/env node
/**
 * Generates brand raster images without new dependencies:
 *   public/icons/icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png (180), favicon-32.png
 *   public/og/default.png (1200×630)
 *
 * Icons: pure Node (tiny PNG encoder with node:zlib + CRC32, anti-aliased shape rasterizer).
 * OG image: rendered with Playwright Chromium (already a dev dependency) from an HTML template using the
 * self-hosted Inter and Studio fonts; falls back to the pure-Node rasterizer with a built-in bitmap font
 * when no browser is available. Force the fallback with --pure.
 *
 * Usage: node scripts/generate-images.mjs [--pure]
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ICON_DIR = join(ROOT, 'public', 'icons');
const OG_DIR = join(ROOT, 'public', 'og');

export const BRAND = {
  accent: '#F56B3D',
  onAccent: '#191B1B',
  background: '#111413',
  text: '#F3F5F3',
  muted: '#AAB2AD',
  tagline: ['Edit, convert and sync subtitles.', 'Free. Private. In your browser.']
};

/* ---------------- PNG encoder ---------------- */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** Encode RGBA pixels (Uint8Array, width*height*4) as a PNG (8-bit RGBA, filter: Sub per row). */
export function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    raw[row] = 1; // Sub filter: compresses flat colour runs well
    for (let x = 0; x < stride; x++) {
      const v = rgba[y * stride + x];
      const left = x >= 4 ? rgba[y * stride + x - 4] : 0;
      raw[row + 1 + x] = (v - left) & 0xff;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

/** Minimal PNG validation: signature, IHDR dimensions, chunk CRCs, IEND present. */
export function inspectPng(buffer) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!sig.every((b, i) => buffer[i] === b)) throw new Error('Bad PNG signature');
  let offset = 8, width = 0, height = 0, ended = false;
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const crc = buffer.readUInt32BE(offset + 8 + length);
    if (crc32(buffer.subarray(offset + 4, offset + 8 + length)) !== crc) throw new Error(`Bad CRC in ${type}`);
    if (type === 'IHDR') { width = buffer.readUInt32BE(offset + 8); height = buffer.readUInt32BE(offset + 12); }
    if (type === 'IEND') { ended = true; break; }
    offset += 12 + length;
  }
  if (!ended) throw new Error('Missing IEND');
  return { width, height };
}

/* ---------------- rasterizer ---------------- */
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

export class Canvas {
  constructor(width, height, background) {
    this.width = width; this.height = height;
    this.data = new Uint8Array(width * height * 4);
    if (background) this.fillRect(0, 0, width, height, background);
  }
  blend(x, y, [r, g, b], alpha) {
    if (alpha <= 0 || x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4, d = this.data;
    const da = d[i + 3] / 255, oa = alpha + da * (1 - alpha);
    if (oa <= 0) return;
    d[i] = Math.round((r * alpha + d[i] * da * (1 - alpha)) / oa);
    d[i + 1] = Math.round((g * alpha + d[i + 1] * da * (1 - alpha)) / oa);
    d[i + 2] = Math.round((b * alpha + d[i + 2] * da * (1 - alpha)) / oa);
    d[i + 3] = Math.round(oa * 255);
  }
  fillRect(x, y, w, h, color) { this.fillRoundRect(x, y, w, h, 0, color); }
  /** Anti-aliased rounded rectangle (4×4 supersampling on edge pixels). */
  fillRoundRect(x, y, w, h, radius, color) {
    const rgb = hex(color), r = Math.min(radius, w / 2, h / 2);
    const inside = (px, py) => {
      if (px < x || py < y || px > x + w || py > y + h) return false;
      const cx = px < x + r ? x + r : px > x + w - r ? x + w - r : px;
      const cy = py < y + r ? y + r : py > y + h - r ? y + h - r : py;
      const dx = px - cx, dy = py - cy;
      return dx * dx + dy * dy <= r * r;
    };
    const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(this.width - 1, Math.ceil(x + w));
    const y0 = Math.max(0, Math.floor(y)), y1 = Math.min(this.height - 1, Math.ceil(y + h));
    const S = 4;
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const solid = px >= x + r && px + 1 <= x + w - r && py >= y && py + 1 <= y + h
          || py >= y + r && py + 1 <= y + h - r && px >= x && px + 1 <= x + w;
        if (solid) { this.blend(px, py, rgb, 1); continue; }
        let hits = 0;
        for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++) if (inside(px + (sx + 0.5) / S, py + (sy + 0.5) / S)) hits++;
        if (hits) this.blend(px, py, rgb, hits / (S * S));
      }
    }
  }
  png() { return encodePng(this.width, this.height, this.data); }
}

/**
 * Brand mark in a 28-unit design grid (matches the SVG in src/build/layout.ts):
 * rounded square rx 7, three round-capped lines (stroke 2.2) at y 10.5/14.5/18.5 from x 7 to 21/15.5/18.5.
 */
const MARK_LINES = [[7, 21, 10.5], [7, 15.5, 14.5], [7, 18.5, 18.5]];
export function drawMark(canvas, { x, y, size, square = true, rounded = true, lineScale = 1 }) {
  const u = size / 28;
  if (square) canvas.fillRoundRect(x, y, size, size, rounded ? 7 * u : 0, BRAND.accent);
  const stroke = 2.2 * u * lineScale, cx = x + 14 * u, cy = y + 14.5 * u;
  for (const [x1, x2, ly] of MARK_LINES) {
    const sx1 = cx + (x1 - 14) * u * lineScale - stroke / 2, sx2 = cx + (x2 - 14) * u * lineScale + stroke / 2;
    const sy = cy + (ly - 14.5) * u * lineScale - stroke / 2;
    canvas.fillRoundRect(sx1, sy, sx2 - sx1, stroke, stroke / 2, BRAND.onAccent);
  }
}

export function iconPng(size, { maskable = false } = {}) {
  if (maskable) {
    // Full-bleed, opaque; glyph kept well inside the 80% safe zone.
    const canvas = new Canvas(size, size, BRAND.accent);
    drawMark(canvas, { x: 0, y: 0, size, square: false, lineScale: 0.82 });
    return canvas.png();
  }
  const canvas = new Canvas(size, size);
  drawMark(canvas, { x: 0, y: 0, size });
  return canvas.png();
}

/** Apple touch icon: opaque square (iOS applies its own mask). */
export function appleTouchPng(size = 180) {
  const canvas = new Canvas(size, size, BRAND.accent);
  drawMark(canvas, { x: 0, y: 0, size, square: false, lineScale: 0.9 });
  return canvas.png();
}

/* ---------------- OG image: pure-Node fallback with a 5×7 bitmap font ---------------- */
const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  a: ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
  b: ['10000', '10000', '10110', '11001', '10001', '10001', '11110'],
  c: ['00000', '00000', '01110', '10000', '10000', '10001', '01110'],
  d: ['00001', '00001', '01101', '10011', '10001', '10001', '01111'],
  e: ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
  i: ['00100', '00000', '01100', '00100', '00100', '00100', '01110'],
  l: ['01100', '00100', '00100', '00100', '00100', '00100', '01110'],
  n: ['00000', '00000', '10110', '11001', '10001', '10001', '10001'],
  o: ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
  r: ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
  s: ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
  t: ['01000', '01000', '11100', '01000', '01000', '01001', '00110'],
  u: ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
  v: ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
  w: ['00000', '00000', '10001', '10001', '10101', '10101', '01010'],
  y: ['00000', '00000', '10001', '10001', '01111', '00001', '01110'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

function drawText(canvas, text, x, y, scale, color) {
  let cx = x;
  for (const ch of text) {
    const glyph = FONT[ch];
    if (!glyph) throw new Error(`Bitmap font has no glyph for "${ch}"`);
    glyph.forEach((row, gy) => [...row].forEach((bit, gx) => {
      if (bit === '1') canvas.fillRect(cx + gx * scale, y + gy * scale, scale, scale, color);
    }));
    cx += 6 * scale;
  }
}

export function ogPngPure() {
  const canvas = new Canvas(1200, 630, BRAND.background);
  drawMark(canvas, { x: 96, y: 112, size: 128 });
  drawText(canvas, 'Subtitle Studio', 96, 300, 10, BRAND.text);
  drawText(canvas, BRAND.tagline[0], 96, 420, 5, BRAND.muted);
  drawText(canvas, BRAND.tagline[1], 96, 480, 5, BRAND.muted);
  canvas.fillRect(0, 622, 1200, 8, BRAND.accent);
  return canvas.png();
}

/* ---------------- OG image: Chromium via Playwright ---------------- */
function fontDataUrl(path) {
  return 'data:font/woff2;base64,' + readFileSync(path).toString('base64');
}

export function ogHtml() {
  const inter = fontDataUrl(join(ROOT, 'node_modules', '@fontsource-variable', 'inter', 'files', 'inter-latin-wght-normal.woff2'));
  const studio = fontDataUrl(join(ROOT, 'assets', 'studio.woff2'));
  const lines = MARK_LINES.map(([x1, x2, y]) => `M${x1} ${y}H${x2}`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${inter}) format('woff2');font-weight:100 900}
@font-face{font-family:Studio;src:url(${studio}) format('woff2');font-weight:700}
html,body{margin:0;width:1200px;height:630px;background:${BRAND.background};color:${BRAND.text};overflow:hidden}
body{font-family:Inter,sans-serif;box-sizing:border-box;padding:96px;display:flex;flex-direction:column;justify-content:center;position:relative}
.mark{width:120px;height:120px;margin-bottom:44px}
h1{font-family:Studio,Inter,sans-serif;font-weight:700;font-size:96px;line-height:1;letter-spacing:-0.01em;margin:0 0 32px}
p{font-size:40px;line-height:1.35;color:${BRAND.muted};margin:0;font-weight:450}
.cues{position:absolute;right:96px;bottom:96px;display:flex;flex-direction:column;align-items:flex-end;gap:14px}
.cues span{display:block;height:14px;border-radius:7px;background:#2A302C}
.bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:${BRAND.accent}}
</style></head><body>
<svg class="mark" viewBox="0 0 28 28"><rect width="28" height="28" rx="7" fill="${BRAND.accent}"/><path d="${lines}" stroke="${BRAND.onAccent}" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>
<h1>Subtitle Studio</h1>
<p>${BRAND.tagline[0]}<br>${BRAND.tagline[1]}</p>
<div class="cues" aria-hidden="true"><span style="width:220px"></span><span style="width:150px"></span><span style="width:190px"></span></div>
<div class="bar"></div>
</body></html>`;
}

async function ogPngBrowser() {
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
    await page.setContent(ogHtml(), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    return await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 1200, height: 630 } });
  } finally {
    await browser.close();
  }
}

/* ---------------- main ---------------- */
function write(path, buffer, width, height) {
  mkdirSync(dirname(path), { recursive: true });
  const info = inspectPng(buffer);
  if (info.width !== width || info.height !== height) throw new Error(`${path}: expected ${width}×${height}, got ${info.width}×${info.height}`);
  writeFileSync(path, buffer);
  console.log(`  ${path.slice(ROOT.length + 1).split('\\').join('/')}  ${width}×${height}  ${(buffer.length / 1024).toFixed(1)} KB`);
}

async function main() {
  const pure = process.argv.includes('--pure');
  console.log('Generating brand images');
  write(join(ICON_DIR, 'icon-192.png'), iconPng(192), 192, 192);
  write(join(ICON_DIR, 'icon-512.png'), iconPng(512), 512, 512);
  write(join(ICON_DIR, 'icon-maskable-512.png'), iconPng(512, { maskable: true }), 512, 512);
  write(join(ICON_DIR, 'apple-touch-icon.png'), appleTouchPng(180), 180, 180);
  write(join(ICON_DIR, 'favicon-32.png'), iconPng(32), 32, 32);
  let og;
  if (!pure) {
    try { og = await ogPngBrowser(); console.log('  OG image rendered with Playwright Chromium'); }
    catch (error) { console.warn(`  Playwright unavailable (${error.message.split('\n')[0]}); using bitmap fallback`); }
  }
  write(join(OG_DIR, 'default.png'), og ?? ogPngPure(), 1200, 630);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(error => { console.error(error); process.exit(1); });
}
