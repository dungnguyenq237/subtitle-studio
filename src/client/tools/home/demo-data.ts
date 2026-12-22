/**
 * Homepage demo + sample data. Pure TypeScript (no DOM, no engine): used at build time for the static
 * no-JS snippet and in the browser for the interactive example and the "Load sample" button.
 * Cue texts come from src/content/home/<locale>.json (demo.cues); only timings live here.
 */

/** When each line is actually spoken in the imaginary clip (ms). */
export const DEMO_SPEECH: [number, number][] = [
  [1000, 3400],
  [3800, 7200],
  [7500, 8400],
  [13000, 16000]
];

/** The demo subtitles arrive this much later than the dialogue. Shifting by -LATE_BY puts them in sync. */
export const DEMO_LATE_BY = 1500;

/** Visible timeline span (ms). */
export const DEMO_SPAN = 20000;

/** Offset slider range and step (ms). */
export const DEMO_OFFSET = { min: -3000, max: 3000, step: 100 } as const;

export interface PlainCue { start: number; end: number; text: string }

/** The "late" subtitle file used by the demo and the homepage sample. */
export function demoCues(texts: string[]): PlainCue[] {
  return DEMO_SPEECH.map(([start, end], i) => ({ start: start + DEMO_LATE_BY, end: end + DEMO_LATE_BY, text: texts[i] ?? '' }));
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** 00:00:01,200 — enough for the static snippet; the live preview uses the engine serializer. */
export function srtTime(ms: number): string {
  const t = Math.max(0, Math.round(ms));
  return `${pad(Math.floor(t / 3600000))}:${pad(Math.floor(t / 60000) % 60)}:${pad(Math.floor(t / 1000) % 60)},${pad(t % 1000, 3)}`;
}

export function toSrt(cues: PlainCue[]): string {
  return cues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}`).join('\n\n') + '\n';
}
