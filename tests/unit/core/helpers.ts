import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Cue } from '../../../src/core';

const root = fileURLToPath(new URL('../../../', import.meta.url));
export const fixture = (name: string): string => readFileSync(`${root}tests/fixtures/core/${name}`, 'utf8');
export const example = (name: string): string => readFileSync(`${root}assets/examples/${name}`, 'utf8');
export const repoFile = (path: string): string => readFileSync(`${root}${path}`, 'utf8');

let n = 0;
export function cue(start: number, end: number, text: string, extra: Partial<Cue> = {}): Cue {
  return { id: `t${++n}`, start, end, text, ...extra };
}
/** Comparable view of cues (ids differ between parses). */
export const view = (cues: Cue[]) => cues.map(c => ({ start: c.start, end: c.end, text: c.text }));
