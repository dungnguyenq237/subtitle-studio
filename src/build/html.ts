/** Build-time HTML helpers. Every interpolated value is escaped unless wrapped with raw(). */
export class Raw { constructor(readonly value: string) {} toString(): string { return this.value; } }
export const raw = (value: string): Raw => new Raw(value);

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

type Value = string | number | boolean | null | undefined | Raw | Value[];

function render(value: Value): string {
  if (value === null || value === undefined || value === false) return '';
  if (Array.isArray(value)) return value.map(render).join('');
  if (value instanceof Raw) return value.value;
  return escapeHtml(value);
}

/** Tagged template: html`<p>${text}</p>` escapes text; nested html`` results are trusted. Returns Raw. */
export function html(strings: TemplateStringsArray, ...values: Value[]): Raw {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += render(values[i]) + strings[i + 1];
  return new Raw(out);
}

/** Attribute map → string. true renders bare attribute, false/undefined omitted. */
export function attrs(map: Record<string, string | number | boolean | undefined | null>): Raw {
  return raw(Object.entries(map)
    .filter(([, v]) => v !== false && v !== undefined && v !== null)
    .map(([k, v]) => (v === true ? ` ${k}` : ` ${k}="${escapeHtml(v)}"`)).join(''));
}

/** Serialize JSON safely for <script type="application/json|ld+json">. */
export function jsonScript(data: unknown): Raw {
  return raw(JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'));
}
