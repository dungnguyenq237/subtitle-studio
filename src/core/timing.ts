import type { Cue, DriftPoints, FrameRate, LinearTransform } from './types';
import { cloneCue } from './cues';
import { subtitleError } from './messages';

/** Shift cues by offsetMs. `range` = inclusive zero-based index range. Negative results: clamp (default), drop or error. */
export function shiftCues(cues: Cue[], offsetMs: number, options: { range?: [number, number]; negative?: 'clamp' | 'drop' | 'error' } = {}):
  { cues: Cue[]; clamped: number; dropped: number } {
  if (!Number.isFinite(offsetMs)) throw subtitleError('invalid-offset');
  const offset = Math.round(offsetMs);
  if (!Number.isSafeInteger(offset)) throw subtitleError('invalid-offset');
  const mode = options.negative ?? 'clamp';
  const [lo, hi] = options.range ?? [0, cues.length - 1];
  let clamped = 0, dropped = 0;
  const out: Cue[] = [];
  cues.forEach((c, i) => {
    const cue = cloneCue(c);
    if (i >= lo && i <= hi) {
      cue.start = c.start + offset;
      cue.end = c.end + offset;
      if (cue.start < 0) {
        if (mode === 'error') throw subtitleError('negative-time', { cue: i + 1 });
        if (mode === 'drop' || cue.end <= 0) { dropped++; return; }
        cue.start = 0;
        clamped++;
      }
    }
    out.push(cue);
  });
  return { cues: out, clamped, dropped };
}

/** Compute the linear map from two reference points. Throws SubtitleError('invalid-drift-points') when degenerate. */
export function driftTransform(points: DriftPoints): LinearTransform {
  const { firstOriginal: fo, firstTarget: ft, lastOriginal: lo, lastTarget: lt } = points;
  if (![fo, ft, lo, lt].every(Number.isFinite) || lo === fo) throw subtitleError('invalid-drift-points');
  const scale = (lt - ft) / (lo - fo);
  if (!(scale > 0) || !Number.isFinite(scale)) throw subtitleError('invalid-drift-points');
  return { scale, offset: ft - fo * scale };
}

export function applyTransform(cues: Cue[], transform: LinearTransform): Cue[] {
  const { scale, offset } = transform;
  if (!Number.isFinite(scale) || !Number.isFinite(offset) || scale <= 0) throw subtitleError('invalid-transform');
  const map = (t: number) => {
    const v = Math.round(t * scale + offset);
    return v < 0 ? 0 : Math.min(v, Number.MAX_SAFE_INTEGER);
  };
  return cues.map(c => {
    const cue = cloneCue(c);
    cue.start = map(c.start);
    cue.end = Math.max(cue.start, map(c.end));
    return cue;
  });
}

const NTSC: Record<string, FrameRate> = {
  '23.976': { num: 24000, den: 1001 }, '23.98': { num: 24000, den: 1001 },
  '29.97': { num: 30000, den: 1001 }, '47.952': { num: 48000, den: 1001 }, '47.95': { num: 48000, den: 1001 },
  '59.94': { num: 60000, den: 1001 }, '119.88': { num: 120000, den: 1001 }, '11.988': { num: 12000, den: 1001 }
};

const gcd = (a: number, b: number): number => { while (b) [a, b] = [b, a % b]; return a; };

/** Parse "23.976", "24000/1001", "25" into an exact rational (common NTSC decimals map to /1001). */
export function parseFrameRate(value: string): FrameRate {
  const raw = String(value ?? '').trim().replace(/\s*fps$/i, '').replace(',', '.');
  const bad = () => subtitleError('invalid-frame-rate', { value: String(value ?? '').slice(0, 20) });
  let rate: FrameRate;
  const frac = /^(\d{1,7})\s*\/\s*(\d{1,7})$/.exec(raw);
  if (frac) {
    const num = Number(frac[1]), den = Number(frac[2]);
    if (!num || !den) throw bad();
    const g = gcd(num, den);
    rate = { num: num / g, den: den / g };
  } else if (/^\d{1,3}(?:\.\d{1,6})?$/.test(raw)) {
    const key = raw.replace(/0+$/, '').replace(/\.$/, '');
    if (NTSC[key]) rate = { ...NTSC[key] };
    else {
      const [i, f = ''] = raw.split('.');
      const den = 10 ** f.length;
      const num = Number(i) * den + Number(f || 0);
      if (!num) throw bad();
      const g = gcd(num, den);
      rate = { num: num / g, den: den / g };
    }
  } else throw bad();
  const fps = rate.num / rate.den;
  if (!(fps >= 1 && fps <= 300)) throw bad();
  return rate;
}

function validRate(r: FrameRate): boolean {
  return Number.isSafeInteger(r?.num) && Number.isSafeInteger(r?.den) && r.num > 0 && r.den > 0;
}

/** Re-time cues authored at `from` fps for playback at `to` fps: t' = round(t * from / to), exact (BigInt). */
export function convertFrameRate(cues: Cue[], from: FrameRate, to: FrameRate): Cue[] {
  if (!validRate(from) || !validRate(to)) throw subtitleError('invalid-frame-rate', { value: `${from?.num}/${from?.den} → ${to?.num}/${to?.den}` });
  const n = BigInt(from.num) * BigInt(to.den);
  const d = BigInt(from.den) * BigInt(to.num);
  const map = (t: number) => {
    const x = BigInt(Math.max(0, Math.round(t))) * n;
    return Number((2n * x + d) / (2n * d));
  };
  return cues.map(c => {
    const cue = cloneCue(c);
    cue.start = map(c.start);
    cue.end = map(c.end);
    return cue;
  });
}
