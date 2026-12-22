/** Storage wrappers that never throw (private mode, disabled storage, quota). */
function store(kind: 'local' | 'session'): Storage | null {
  try { const s = kind === 'local' ? window.localStorage : window.sessionStorage; const k = '__ss_probe'; s.setItem(k, '1'); s.removeItem(k); return s; } catch { return null; }
}
export function storageAvailable(kind: 'local' | 'session' = 'local'): boolean { return store(kind) !== null; }

export function readJson<T>(key: string, fallback: T, kind: 'local' | 'session' = 'local'): T {
  try { const raw = store(kind)?.getItem(key); return raw ? JSON.parse(raw) as T : fallback; } catch { return fallback; }
}
export function writeJson(key: string, value: unknown, kind: 'local' | 'session' = 'local'): boolean {
  try { const s = store(kind); if (!s) return false; s.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
export function remove(key: string, kind: 'local' | 'session' = 'local'): void {
  try { store(kind)?.removeItem(key); } catch { }
}

/** Non-sensitive preferences (export format, thresholds, UI options). Never subtitle content. */
const PREFS = 'ss-prefs';
export function getPref<T>(key: string, fallback: T): T {
  const prefs = readJson<Record<string, unknown>>(PREFS, {});
  return key in prefs ? prefs[key] as T : fallback;
}
export function setPref(key: string, value: unknown): void {
  const prefs = readJson<Record<string, unknown>>(PREFS, {});
  prefs[key] = value;
  writeJson(PREFS, prefs);
}
