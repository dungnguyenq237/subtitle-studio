/**
 * Optional real waveform, computed only when the user clicks "Show waveform". The local file is decoded with
 * Web Audio (in memory, never uploaded), reduced to peaks, and the decoded audio is released immediately.
 * Limits keep memory reasonable: decoding expands compressed audio to raw PCM.
 */
export const WAVE_MAX_BYTES = 200 * 1024 * 1024;
export const WAVE_MAX_DURATION_MS = 20 * 60 * 1000;
export const PEAKS_PER_SECOND = 100;

/** Max absolute amplitude per bucket, normalized to 0..1 (pure). */
export function computePeaks(channels: Float32Array[], sampleRate: number, perSecond = PEAKS_PER_SECOND): Float32Array {
  const length = channels[0]?.length ?? 0;
  const bucket = Math.max(1, Math.floor(sampleRate / perSecond));
  const out = new Float32Array(Math.ceil(length / bucket));
  let max = 0;
  for (let b = 0; b < out.length; b++) {
    let peak = 0;
    const end = Math.min(length, (b + 1) * bucket);
    for (const ch of channels) for (let i = b * bucket; i < end; i++) { const v = ch[i] < 0 ? -ch[i] : ch[i]; if (v > peak) peak = v; }
    out[b] = peak;
    if (peak > max) max = peak;
  }
  if (max > 0) for (let b = 0; b < out.length; b++) out[b] /= max;
  return out;
}

export type WaveError = 'tooLarge' | 'tooLong' | 'unsupported' | 'decode';

export async function decodePeaks(file: File, durationMs: number): Promise<{ data: Float32Array; perSecond: number } | { error: WaveError }> {
  if (file.size > WAVE_MAX_BYTES) return { error: 'tooLarge' };
  if (durationMs > WAVE_MAX_DURATION_MS) return { error: 'tooLong' };
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return { error: 'unsupported' };
  const context = new Ctor();
  try {
    let bytes: ArrayBuffer | null = await file.arrayBuffer();
    let audio: AudioBuffer | null = await context.decodeAudioData(bytes);
    bytes = null;
    const channels: Float32Array[] = [];
    for (let c = 0; c < Math.min(2, audio.numberOfChannels); c++) channels.push(audio.getChannelData(c));
    const data = computePeaks(channels, audio.sampleRate);
    audio = null;
    channels.length = 0;
    return { data, perSecond: PEAKS_PER_SECOND };
  } catch {
    return { error: 'decode' };
  } finally {
    void context.close().catch(() => undefined);
  }
}
