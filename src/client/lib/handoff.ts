/**
 * Cross-tool workflow without re-selecting the file. The current subtitle is kept in sessionStorage
 * (this tab only, cleared when the tab closes) only after the user clicks a "Continue with" link.
 * Nothing is sent anywhere; nothing is placed in URLs.
 */
import { readJson, remove, writeJson } from './storage';

const KEY = 'ss-handoff';
const MAX_CHARS = 4_000_000;

export interface Handoff { name: string; text: string; from: string; at: number }

export function stashHandoff(name: string, text: string, from: string): boolean {
  if (text.length > MAX_CHARS) return false;
  return writeJson(KEY, { name, text, from, at: Date.now() } satisfies Handoff, 'session');
}

/** Read and clear. Expires after 30 minutes. */
export function takeHandoff(): Handoff | null {
  const value = readJson<Handoff | null>(KEY, null, 'session');
  remove(KEY, 'session');
  if (!value || typeof value.text !== 'string' || Date.now() - value.at > 30 * 60 * 1000) return null;
  return value;
}
