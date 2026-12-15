/**
 * The visitor's cookie choice for the marketing tags, kept in
 * localStorage (or in memory when storage is blocked) for 6 months, the
 * CNIL's usual span: after that the banner asks again. A tiny external
 * store, read with useSyncExternalStore (no hydration mismatch: the
 * server snapshot is "unknown").
 */
export type ConsentChoice = 'granted' | 'denied';

const KEY = 'oralign.cookie-consent';
const CHANGE_EVENT = 'oralign:consent-change';
/** Footer « Cookies » link → the loader shows the banner again. */
export const CONSENT_REOPEN_EVENT = 'oralign:cookie-preferences';
export const CONSENT_MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000;

let memoryRaw: string | null = null;
let bannerAvailable = false;

export function parseConsent(raw: string | null, now: number = Date.now()): ConsentChoice | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { choice?: unknown; at?: unknown };
    const fresh = typeof value.at === 'number' && now - value.at >= 0 && now - value.at < CONSENT_MAX_AGE_MS;
    if (fresh && (value.choice === 'granted' || value.choice === 'denied')) return value.choice;
  } catch {
    // A broken value is no choice.
  }
  return null;
}

export function readConsentRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY) ?? memoryRaw;
  } catch {
    return memoryRaw;
  }
}

export function writeConsent(choice: ConsentChoice): void {
  memoryRaw = JSON.stringify({ choice, at: Date.now() });
  try {
    window.localStorage.setItem(KEY, memoryRaw);
  } catch {
    // Storage blocked: the choice lasts for this page load.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeConsent(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** Whether a banner can be reopened (tags configured, consent required). */
export function setCookieBannerAvailable(available: boolean): void {
  if (bannerAvailable === available) return;
  bannerAvailable = available;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function isCookieBannerAvailable(): boolean {
  return bannerAvailable;
}

export function openCookiePreferences(): void {
  window.dispatchEvent(new Event(CONSENT_REOPEN_EVENT));
}
