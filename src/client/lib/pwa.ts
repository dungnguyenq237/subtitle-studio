/**
 * Service worker registration + update/offline notices.
 * - Registers /sw.js after load, only in secure contexts (https or localhost) with SW support.
 * - New versions wait until the visitor chooses Reload (no forced refresh mid-edit).
 * - No install prompt: beforeinstallprompt is deliberately not intercepted.
 * The worker never caches user files, cross-origin requests (ads/analytics) or non-GET requests.
 */
import { t } from './i18n';
import { toast } from './status';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export function canUseServiceWorker(win: Pick<Window, 'location' | 'navigator'> = window): boolean {
  if (!('serviceWorker' in win.navigator) || !win.navigator.serviceWorker) return false;
  return win.location.protocol === 'https:' || LOCAL_HOSTS.has(win.location.hostname);
}

let prompted = false;
function promptUpdate(waiting: ServiceWorker): void {
  if (prompted) return;
  prompted = true;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    location.reload();
  });
  toast(t('update.available'), {
    label: t('update.reload'),
    onClick: () => waiting.postMessage({ type: 'SKIP_WAITING' })
  });
}

function watchRegistration(registration: ServiceWorkerRegistration): void {
  // Only offer an update when a previous version controls this page (not on first install).
  if (registration.waiting && navigator.serviceWorker.controller) promptUpdate(registration.waiting);
  registration.addEventListener('updatefound', () => {
    const installing = registration.installing;
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) promptUpdate(installing);
    });
  });
}

function watchConnectivity(): void {
  let notified = false;
  addEventListener('offline', () => {
    if (notified) return;
    notified = true;
    toast(t('offline.notice'));
  });
  addEventListener('online', () => { notified = false; });
}

let started = false;
export function registerServiceWorker(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  watchConnectivity();
  if (!canUseServiceWorker()) return;
  const register = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' })
      .then(watchRegistration)
      .catch(error => console.warn('[pwa] Service worker unavailable; the site works online.', error));
  };
  if (document.readyState === 'complete') register();
  else addEventListener('load', register, { once: true });
}
