import type { DecodeCandidate, DecodeResult, EncodingName } from './types';

export const SUPPORTED_ENCODINGS: EncodingName[] = [
  'utf-8', 'utf-16le', 'utf-16be', 'windows-1252', 'windows-1258', 'iso-8859-1', 'windows-1250', 'windows-1251',
  'shift_jis', 'gb18030', 'big5', 'euc-kr'
];

/* ---------- windows-1252 reverse map (for mojibake repair) ---------- */
const CP1252_HIGH = [
  0x20ac, -1, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160, 0x2039, 0x0152, -1, 0x017d, -1,
  -1, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, -1, 0x017e, 0x0178
];
const REVERSE = new Map<number, number>();
CP1252_HIGH.forEach((cp, i) => { if (cp > 0) REVERSE.set(cp, 0x80 + i); });

/** Byte value a character would have had in windows-1252 / latin-1, or -1. */
function byteOf(code: number): number {
  if (code < 0x100) return code;
  return REVERSE.get(code) ?? -1;
}

function mojibakePass(text: string): { text: string; fixes: number } {
  let out = '';
  let fixes = 0;
  let i = 0;
  const n = text.length;
  while (i < n) {
    const b0 = byteOf(text.charCodeAt(i));
    if (b0 >= 0xc2 && b0 <= 0xf4 && i + 1 < n) {
      const need = b0 < 0xe0 ? 1 : b0 < 0xf0 ? 2 : 3;
      let cp = b0 & (need === 1 ? 0x1f : need === 2 ? 0x0f : 0x07);
      let ok = i + need < n;
      for (let k = 1; ok && k <= need; k++) {
        const b = byteOf(text.charCodeAt(i + k));
        if (b < 0x80 || b > 0xbf) { ok = false; break; }
        if (k === 1) {
          if (b0 === 0xe0 && b < 0xa0) ok = false;
          if (b0 === 0xed && b >= 0xa0) ok = false;
          if (b0 === 0xf0 && b < 0x90) ok = false;
          if (b0 === 0xf4 && b >= 0x90) ok = false;
        }
        cp = (cp << 6) | (b & 0x3f);
      }
      if (ok) {
        out += String.fromCodePoint(cp);
        i += need + 1;
        fixes++;
        continue;
      }
    }
    out += text[i];
    i++;
  }
  return { text: out, fixes };
}

/** Repair UTF-8 text that was mis-decoded as windows-1252/latin-1 ("Tiáº¿ng" → "Tiếng"). Handles double encoding. */
export function fixMojibake(text: string): { text: string; changed: boolean; fixes: number } {
  const input = String(text ?? '');
  let cur = input;
  let fixes = 0;
  for (let pass = 0; pass < 3; pass++) {
    const r = mojibakePass(cur);
    if (!r.fixes) break;
    fixes += r.fixes;
    cur = r.text;
  }
  return { text: cur, changed: cur !== input, fixes: cur !== input ? fixes : 0 };
}

/* ---------- decoding ---------- */
const BOMS: { enc: EncodingName; bytes: number[] }[] = [
  { enc: 'utf-8', bytes: [0xef, 0xbb, 0xbf] }, { enc: 'utf-16le', bytes: [0xff, 0xfe] }, { enc: 'utf-16be', bytes: [0xfe, 0xff] }
];

function bomOf(bytes: Uint8Array): EncodingName | null {
  for (const b of BOMS) if (b.bytes.every((v, i) => bytes[i] === v)) return b.enc;
  return null;
}

/** UTF-16 without BOM: ASCII-heavy text has a zero byte in every other position. */
function nullByteGuess(bytes: Uint8Array): EncodingName | null {
  const len = Math.min(bytes.length, 4096) & ~1;
  if (len < 4) return null;
  let even = 0, odd = 0;
  for (let i = 0; i < len; i += 2) { if (bytes[i] === 0) even++; if (bytes[i + 1] === 0) odd++; }
  const half = len / 2;
  if (odd / half > 0.3 && even / half < 0.05) return 'utf-16le';
  if (even / half > 0.3 && odd / half < 0.05) return 'utf-16be';
  return null;
}

function countReplacements(s: string): number {
  let n = 0;
  for (let i = s.indexOf('\uFFFD'); i >= 0; i = s.indexOf('\uFFFD', i + 1)) n++;
  return n;
}

function rawDecode(bytes: Uint8Array, enc: EncodingName, fatal = false): string | null {
  try {
    const text = new TextDecoder(enc, { fatal, ignoreBOM: true }).decode(bytes);
    return enc === 'windows-1258' ? text.normalize('NFC') : text;
  } catch {
    return null;
  }
}

function decodeAs(bytes: Uint8Array, enc: EncodingName): DecodeResult | null {
  const bom = bomOf(bytes);
  const hadBom = bom !== null && bom === enc;
  const body = hadBom ? bytes.subarray(enc === 'utf-8' ? 3 : 2) : bytes;
  const text = rawDecode(body, enc);
  if (text === null) return null;
  return { text, encoding: enc, hadBom, confidence: 'high', replacements: countReplacements(text) };
}

/* ---------- plausibility scoring ---------- */
const COMMON_HAN = new Set(Array.from('的一是不了人我在有他这中大来上国个到说们为子和你地出道也时年得就那要下以生会自着去之过家学对可她里后小么心多天而能好都然没日于起还发成事只作当想看文无开手十用主行方又如前所本见经头面公同三已老从动两长知民样现分将外但身些与高意进把法此实回二理美点月明其种声全工己话儿者向情部正名定女问力机给等几很业最间新什打便位因重被走电四第门相次东政海口使教西再平真听世气信北少关并内加化由却代军产入先山五太水万市眼体别处总才场师书比住员九笑性通目华报立马命张活难神数件安表原车白应路期叫死常提感金何更反合放做系计或司利受光王果亲界及今京务制解各任至清物台象记边共风战干接它许八特觉望直服毛林题建南度统色字请交爱让认算论百吃义科怎元社术结六功指思非流每青管夫连远资队跟带花快条院变联言权往展该领传近留红治决周保达办运武半候七必城父强步完革深区即求品士转量空甚众技轻程告江语英基派满式李息写呢识极令黄德收脸钱党倒未持取设始版双历越史商千片容研像找友孩站广改议形委早房音火际则首单据导影失拿网香似斯专石若兵弟谁校读志飞观争究包组造落视济喜离虽坏兴致注县维规际這來國個說們為時會對後麼發開當過還沒點問現種實見動經頭長兩樣將體話學裡還裏電間應關讓請邊從無為與' ));
const COMMON_HANGUL = new Set(Array.from('이다는에가을의고하지서어아요나한기도리로니해사시그게습있수대것내거들면와만보자우일주오인라되상정여전부과저말제원중네까속안소생연선분성세무위장러신사람이런지금우리그래요없어했다'));
const VIET_LETTERS = new Set(Array.from('ăâđêôơưĂÂĐÊÔƠƯ'));

function isLatinLetter(cp: number): boolean {
  return (cp >= 0x41 && cp <= 0x5a) || (cp >= 0x61 && cp <= 0x7a) || (cp >= 0xc0 && cp <= 0x24f && cp !== 0xd7 && cp !== 0xf7) || (cp >= 0x1e00 && cp <= 0x1eff);
}

function scriptOf(cp: number): number {
  if (isLatinLetter(cp)) return 1;
  if (cp >= 0x400 && cp <= 0x52f) return 2;
  if (cp >= 0x370 && cp <= 0x3ff) return 3;
  if ((cp >= 0x3040 && cp <= 0x30ff) || (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0xff61 && cp <= 0xff9f)) return 4;
  if (cp >= 0xac00 && cp <= 0xd7a3) return 5;
  return 0;
}

/** Higher = more plausible text. Sampled for bounded work. */
export function plausibility(text: string): number {
  const sample = text.length > 200000 ? text.slice(0, 200000) : text;
  let score = 0;
  let prev = 0;
  let wordScripts = 0;
  let mixed = 0;
  for (const ch of sample) {
    const cp = ch.codePointAt(0)!;
    if (cp === 0xfffd) score -= 10;
    else if ((cp < 0x20 && cp !== 9 && cp !== 10 && cp !== 13) || (cp >= 0x7f && cp <= 0x9f)) score -= 5;
    else if (cp >= 0x1ea0 && cp <= 0x1ef9) score += 2;
    else if (VIET_LETTERS.has(ch)) score += 1.5;
    else if (cp >= 0xc0 && cp <= 0xff && cp !== 0xd7 && cp !== 0xf7) score += 0.3;
    else if (cp >= 0x3040 && cp <= 0x30ff) score += 1.5;
    else if (cp >= 0xff61 && cp <= 0xff9f) score -= 1;
    else if (cp >= 0x4e00 && cp <= 0x9fff) score += COMMON_HAN.has(ch) ? 1.5 : 0.1;
    else if (cp >= 0xac00 && cp <= 0xd7a3) score += COMMON_HANGUL.has(ch) ? 1.5 : 0.1;
    else if (cp >= 0x400 && cp <= 0x4ff) score += 0.5;
    else if (cp >= 0x300 && cp <= 0x36f) score += isLatinLetter(prev) ? 1 : -3;
    else if (cp >= 0xe000 && cp <= 0xf8ff) score -= 3;
    else if (cp >= 0x2500 && cp <= 0x25ff) score -= 1;
    const sc = scriptOf(cp);
    if (sc) {
      const bit = 1 << sc;
      if (wordScripts && !(wordScripts & bit)) { mixed++; }
      wordScripts |= bit;
    } else if (!(cp >= 0x300 && cp <= 0x36f)) wordScripts = 0;
    prev = cp;
  }
  score -= 2 * mixed;
  score -= 4 * fixMojibake(sample).fixes;
  return score;
}

/** Plausible decodings ranked by score (for the encoding fixer preview). */
export function candidateDecodings(bytes: Uint8Array, encodings: EncodingName[] = SUPPORTED_ENCODINGS): DecodeCandidate[] {
  const bom = bomOf(bytes);
  const nul = nullByteGuess(bytes);
  const hasHigh = bytes.some(b => b >= 0x80);
  const out: DecodeCandidate[] = [];
  encodings.forEach((enc, order) => {
    const r = decodeAs(bytes, enc);
    if (!r) return;
    let score = plausibility(r.text) - order * 0.01;
    if (enc === 'utf-16le' || enc === 'utf-16be') {
      if (bom === enc || nul === enc) score += 50; else score -= 50;
    } else if (nul) score -= 50;
    if (bom && bom === enc) score += 100;
    else if (bom && bom !== enc) score -= 30;
    if (enc === 'utf-8' && hasHigh && rawDecode(bom === 'utf-8' ? bytes.subarray(3) : bytes, 'utf-8', true) !== null) {
      // Multi-byte sequences that are strictly valid UTF-8 are very unlikely to be accidental. If the result
      // still looks garbled it is double-encoded text: judge it after mojibake repair instead of preferring a
      // legacy code page that merely produces different garbage (e.g. Cyrillic from windows-1251).
      score = Math.max(score, plausibility(fixMojibake(r.text).text) - order * 0.01) + 40;
    }
    out.push({ ...r, score: Math.round(score * 100) / 100 });
  });
  out.sort((a, b) => b.score - a.score);
  for (let i = 0; i < out.length; i++) {
    const gap = i === 0 ? (!out[1] || out[1].text === out[0].text ? Infinity : out[0].score - out[1].score) : 0;
    out[i].confidence = i === 0 ? (gap > 20 ? 'high' : gap > 4 ? 'medium' : 'low') : 'low';
  }
  return out;
}

/** Decode bytes. 'auto' uses BOM, then UTF-16 null-byte heuristics, then strict UTF-8, then ranked legacy encodings. */
export function decodeBytes(bytes: Uint8Array, encoding: EncodingName | 'auto' = 'auto'): DecodeResult {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (encoding !== 'auto') {
    const r = decodeAs(data, encoding);
    if (r) return r;
    return decodeAs(data, 'utf-8')!;
  }
  const bom = bomOf(data);
  if (bom) return decodeAs(data, bom)!;
  const nul = nullByteGuess(data);
  if (nul) return { ...decodeAs(data, nul)!, confidence: 'medium' };
  const strict = rawDecode(data, 'utf-8', true);
  if (strict !== null) return { text: strict, encoding: 'utf-8', hadBom: false, confidence: 'high', replacements: 0 };
  const legacy = candidateDecodings(data, SUPPORTED_ENCODINGS.filter(e => e !== 'utf-16le' && e !== 'utf-16be'));
  const best = legacy[0];
  if (!best) return decodeAs(data, 'utf-8')!;
  const { score: _score, ...result } = best;
  return result;
}

/** UTF-8 bytes with optional BOM. */
export function encodeUtf8(text: string, bom = false): Uint8Array {
  const body = new TextEncoder().encode(String(text ?? ''));
  if (!bom) return body;
  const out = new Uint8Array(body.length + 3);
  out.set([0xef, 0xbb, 0xbf]);
  out.set(body, 3);
  return out;
}
