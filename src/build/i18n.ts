/** Build-time message catalogs. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Translate, Vars } from './types';

export const MESSAGES_DIR = join(process.cwd(), 'src', 'i18n', 'messages');
/** Namespaces shipped to every interface language at runtime. */
export const SHARED_NAMESPACES = ['common', 'tools'] as const;

const cache = new Map<string, Record<string, string>>();

/** Merge all namespace files for a language: src/i18n/messages/<code>/*.json */
export function loadMessages(code: string, namespaces?: readonly string[]): Record<string, string> {
  const cacheKey = code + ':' + (namespaces?.join(',') ?? '*');
  const hit = cache.get(cacheKey);
  if (hit) return hit;
  const dir = join(MESSAGES_DIR, code);
  const out: Record<string, string> = {};
  if (existsSync(dir)) {
    for (const file of readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
      const ns = file.replace(/\.json$/, '');
      if (namespaces && !namespaces.includes(ns)) continue;
      Object.assign(out, JSON.parse(readFileSync(join(dir, file), 'utf8')) as Record<string, string>);
    }
  }
  cache.set(cacheKey, out);
  return out;
}

export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}

/** Translator with English fallback. Unknown keys throw at build time so typos never ship. */
export function createTranslator(code: string, extra: Record<string, string> = {}, fallbackExtra: Record<string, string> = {}): Translate {
  const own = { ...loadMessages(code), ...extra };
  const en = { ...loadMessages('en'), ...fallbackExtra };
  return (key, vars) => {
    const template = own[key] ?? en[key];
    if (template === undefined) throw new Error(`Missing message key "${key}"`);
    return interpolate(template, vars);
  };
}

export function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${Math.round(bytes / 1024 / 1024)} MB` : `${Math.round(bytes / 1024)} KB`;
}
