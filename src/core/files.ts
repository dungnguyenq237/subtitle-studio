/** Filenames and CSV cell safety. */

/** Neutralize spreadsheet formula injection for a CSV cell (prefix ' for = + - @ \t \r) and quote (RFC 4180). */
export function csvCell(value: string): string {
  let v = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
  return /[",\r\n]/.test(v) || /^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

const RESERVED = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i;
const KNOWN_EXT = /\.(srt|vtt|webvtt|ass|ssa|sbv|ttml|dfxp|xml|txt|csv|json|sub|zip)$/i;
const MAX_LEN = 120;

function truncate(s: string, max: number): string {
  const chars = Array.from(s);
  return chars.length > max ? chars.slice(0, max).join('') : s;
}

/** Safe base filename (no path separators, control chars, reserved names), max 120 chars. */
export function safeFilename(name: string, extension?: string): string {
  let base = String(name ?? '').normalize('NFC');
  base = base.split(/[/\\]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  base = base.replace(/[\u0000-\u001F\u007F-\u009F<>:"|?*\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '_');
  let ext = extension ? String(extension).replace(/^\.+/, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 10) : '';
  if (ext) base = base.replace(KNOWN_EXT, '');
  base = base.replace(/_{2,}/g, '_').replace(/\s+/g, ' ').replace(/^[\s.]+|[\s.]+$/g, '');
  const stem = base.split('.')[0];
  if (RESERVED.test(stem.trim())) base = '_' + base;
  if (!base || /^_+$/.test(base)) base = 'subtitles';
  if (ext) ext = '.' + ext.toLowerCase();
  base = truncate(base, MAX_LEN - ext.length).replace(/[\s.]+$/g, '') || 'subtitles';
  return base + ext;
}

function splitExt(name: string): [string, string] {
  const slash = Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\'));
  const dot = name.lastIndexOf('.');
  return dot > slash + 1 && dot < name.length - 1 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
}

/** Make names unique (case-insensitive): "a.srt", "a (2).srt"… preserving extensions. */
export function uniqueFilenames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map(n => {
    const name = String(n ?? '');
    if (!used.has(name.toLowerCase())) { used.add(name.toLowerCase()); return name; }
    const [stem, ext] = splitExt(name);
    for (let k = 2; ; k++) {
      const candidate = `${stem} (${k})${ext}`;
      if (!used.has(candidate.toLowerCase())) { used.add(candidate.toLowerCase()); return candidate; }
    }
  });
}

/** Replace extension: "movie.en.srt" + "vtt" -> "movie.en.vtt" */
export function replaceExtension(name: string, extension: string): string {
  const ext = String(extension ?? '').replace(/^\.+/, '');
  const [stem] = splitExt(String(name ?? ''));
  return ext ? `${stem}.${ext}` : stem;
}
