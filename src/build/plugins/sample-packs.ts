/**
 * Build plugin: packs public/examples/files/sample-* into dist/examples/packs/subtitle-studio-samples.zip
 * (linked from /examples/). Deterministic: sorted entries and a fixed modification time.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync, strToU8, type Zippable } from 'fflate';

const README = `Subtitle Studio sample subtitle files
=====================================

Original sample files written for Subtitle Studio (https://subtitle-studio-wwny.onrender.com/examples/).
They contain no copyrighted dialogue.

License: CC0 1.0 Universal (public domain dedication)
https://creativecommons.org/publicdomain/zero/1.0/
You may copy, modify and distribute these files, even for commercial purposes, without asking permission.

Some files are broken or use legacy encodings on purpose (see the examples page for a description of each):
  sample-broken.srt              structural faults for repair testing (BOM, mixed line endings)
  sample-windows-1252.srt        Windows-1252 encoded, not UTF-8
  sample-vietnamese-mojibake.srt UTF-8 text that was decoded with the wrong encoding
`;

const MTIME = new Date('2026-12-22T00:00:00Z');

export default async function samplePacks(ctx: { outDir: string; root: string }): Promise<void> {
  const dir = join(ctx.root, 'public', 'examples', 'files');
  if (!existsSync(dir)) return;
  const files = readdirSync(dir).filter(f => f.startsWith('sample-')).sort();
  if (!files.length) return;
  const entries: Zippable = { 'subtitle-studio-samples/README.txt': [strToU8(README.replace(/\n/g, '\r\n')), { mtime: MTIME }] };
  for (const file of files) entries[`subtitle-studio-samples/${file}`] = [new Uint8Array(readFileSync(join(dir, file))), { mtime: MTIME }];
  const zip = zipSync(entries, { level: 9 });
  const outDir = join(ctx.outDir, 'examples', 'packs');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'subtitle-studio-samples.zip'), zip);
}
