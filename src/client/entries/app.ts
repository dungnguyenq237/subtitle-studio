/** Shared shell behaviour on every page: theme, menus, language, favorites, share, recent tools, PWA. */
import { $, $$ } from '../lib/dom';
import { overlayMessages, pageData, t } from '../lib/i18n';
import { isFavorite, recordRecent, toggleFavorite } from '../lib/retention';
import { copyText } from '../lib/download';
import { toast } from '../lib/status';
import { track } from '../lib/analytics';
import { registerServiceWorker } from '../lib/pwa';

const root = document.documentElement;
const data = pageData();

/* ---------- theme ---------- */
const THEME_KEY = 'site-theme';
const media = matchMedia('(prefers-color-scheme: dark)');
function applyTheme(preference: string) {
  const resolved = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;
  root.style.colorScheme = resolved;
  $$('[data-theme-choice]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === preference)));
}
function currentTheme(): string {
  try { const v = localStorage.getItem(THEME_KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch { return 'system'; }
}
function saveTheme(value: string) {
  try {
    if (value === 'system') localStorage.setItem(THEME_KEY, 'system');
    else localStorage.setItem(THEME_KEY, value);
  } catch { /* storage disabled: preference lasts for this page only */ }
}
applyTheme(currentTheme());
media.addEventListener('change', () => applyTheme(currentTheme()));
$$('[data-theme-choice]').forEach(button => button.addEventListener('click', () => {
  const value = button.dataset.themeChoice ?? 'system';
  saveTheme(value);
  applyTheme(value);
}));
addEventListener('storage', e => { if (e.key === THEME_KEY || e.key === null) applyTheme(currentTheme()); });

/* ---------- menus ---------- */
const menus = $$<HTMLDetailsElement>('details[data-menu]');
const navToggle = $('[data-nav-toggle]');
function closeNav() { $('#site-nav')?.removeAttribute('data-open'); navToggle?.setAttribute('aria-expanded', 'false'); }
document.addEventListener('click', e => {
  for (const menu of menus) if (menu.open && !menu.contains(e.target as Node)) menu.open = false;
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  for (const menu of menus) if (menu.open) { menu.open = false; menu.querySelector('summary')?.focus(); }
  const nav = $('#site-nav');
  if (nav?.hasAttribute('data-open')) { closeNav(); navToggle?.focus(); }
});
navToggle?.addEventListener('click', () => {
  const nav = $('#site-nav'); if (!nav) return;
  const open = !nav.hasAttribute('data-open');
  nav.toggleAttribute('data-open', open);
  navToggle.setAttribute('aria-expanded', String(open));
});

/* ---------- language ---------- */
const LANG_KEY = 'site-language';
const select = $<HTMLSelectElement>('#site-language');
const notice = $('[data-lang-notice]');

function storedLanguage(): string | null { try { return localStorage.getItem(LANG_KEY); } catch { return null; } }
function storeLanguage(code: string) { try { localStorage.setItem(LANG_KEY, code); } catch { /* ignore */ } }
const optionFor = (code: string) => select?.querySelector<HTMLOptionElement>(`option[value="${CSS.escape(code)}"]`) ?? null;
const languageName = (code: string) => optionFor(code)?.textContent ?? code;
const languageDir = (code: string) => optionFor(code)?.dir || 'ltr';

/** Translate shared UI (header, footer, menus, shared controls) for interface languages without static pages. */
async function applyRuntimeLanguage(code: string): Promise<boolean> {
  try {
    const response = await fetch(`/i18n/${encodeURIComponent(code)}.json`, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(String(response.status));
    const catalog = await response.json() as Record<string, string>;
    overlayMessages(catalog);
    const dir = languageDir(code);
    for (const node of $$('[data-i18n]')) {
      const value = catalog[node.dataset.i18n!];
      if (typeof value === 'string') { node.textContent = value; node.lang = code; node.dir = dir; }
    }
    for (const node of $$('[data-i18n-attr]')) {
      for (const pair of node.dataset.i18nAttr!.split(';')) {
        const [attr, key] = pair.split(':');
        if (attr && key && typeof catalog[key] === 'string') node.setAttribute(attr, catalog[key]);
      }
    }
    for (const region of $$('.site-header, .site-footer')) { region.lang = code; region.dir = dir; }
    if (select) select.value = code;
    if (notice) {
      notice.textContent = (catalog['lang.englishOnly'] ?? t('lang.englishOnly')).replace('{language}', languageName(code));
      notice.lang = code; notice.dir = dir; notice.hidden = false;
    }
    root.dataset.uiLanguage = code;
    return true;
  } catch {
    if (notice) { notice.textContent = t('lang.unavailable'); notice.hidden = false; }
    if (select) select.value = data.locale;
    return false;
  }
}

function navigateTo(path: string) {
  const url = new URL(path, location.href);
  url.hash = location.hash;
  location.assign(url.toString());
}

select?.addEventListener('change', () => {
  const code = select.value;
  storeLanguage(code);
  track('language_changed', { locale: code });
  const target = data.alternates[code];
  if (target) { navigateTo(target); return; }
  if (data.locale !== 'en' && data.alternates.en) {
    // Runtime UI translation applies on English pages; go there and keep the choice.
    const url = new URL(data.alternates.en, location.href);
    url.searchParams.set('lang', code);
    navigateTo(url.pathname + url.search);
    return;
  }
  const url = new URL(location.href);
  if (code === 'en') url.searchParams.delete('lang'); else url.searchParams.set('lang', code);
  history.replaceState(null, '', url);
  if (code === 'en') { location.reload(); return; }
  void applyRuntimeLanguage(code);
});

(function initLanguage() {
  const param = new URL(location.href).searchParams.get('lang');
  const preferred = param ?? storedLanguage();
  if (!preferred || preferred === data.locale || !optionFor(preferred)) return;
  const alternate = data.alternates[preferred];
  if (alternate) {
    // Never auto-redirect (crawlers and visitors keep the URL they asked for): offer the translated page.
    if (!notice) return;
    const link = document.createElement('a');
    link.href = alternate; link.lang = preferred; link.textContent = languageName(preferred);
    const [before, after = ''] = t('lang.available', { language: '\u0000' }).split('\u0000');
    notice.replaceChildren(document.createTextNode(before), link, document.createTextNode(after));
    notice.hidden = false;
    return;
  }
  if (data.locale === 'en') void applyRuntimeLanguage(preferred);
})();

/* ---------- favorites, share, recent ---------- */
for (const button of $$('[data-favorite]')) {
  const slug = button.dataset.favorite!;
  const sync = (on: boolean) => {
    button.setAttribute('aria-pressed', String(on));
    const label = on ? t('action.unfavorite') : t('action.favorite');
    button.setAttribute('aria-label', label); button.title = label;
  };
  sync(isFavorite(slug));
  button.addEventListener('click', () => sync(toggleFavorite(slug)));
}
for (const button of $$('[data-share]')) {
  button.addEventListener('click', async () => {
    // Shares only the page URL — never subtitle content.
    const url = location.origin + location.pathname;
    if (navigator.share) {
      try { await navigator.share({ title: document.title, url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    toast((await copyText(url)) ? t('action.linkCopied') : t('status.copyFailed'));
  });
}
if (data.kind === 'tool' || data.kind === 'editor') {
  const slug = data.pageId.replace(/^tool:/, '');
  recordRecent(slug);
  track(data.kind === 'editor' ? 'editor_opened' : 'tool_opened', { tool: slug, locale: data.locale });
} else if (data.kind === 'guide') {
  track('guide_opened', { locale: data.locale });
}

registerServiceWorker();
