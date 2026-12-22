'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { BOOKING_SENT_EVENT, eventForHref } from '@/lib/marketing/events';
import { injectTags, trackEvent, trackPageView } from '@/lib/marketing/load-tags';
import { isTrackedPath, safeTags, type MarketingTags } from '@/lib/marketing/providers';
import { fetchPublicMarketingSettings } from '@/lib/api/marketing.service';
import {
  CONSENT_REOPEN_EVENT,
  parseConsent,
  readConsentRaw,
  setCookieBannerAvailable,
  subscribeConsent,
  writeConsent,
  type ConsentChoice,
} from '@/lib/marketing/consent';
import { CookieBanner } from './cookie-banner';

/** Server render and first client render: the choice is not known yet. */
const UNKNOWN = '\u0000unknown';

/** Lets the vendors' requests leave before a click unloads the page. */
const EVENT_FLUSH_MS = 150;

/**
 * The public site's marketing tags (Paramètres → Marketing), mounted
 * once in the root layout.
 *
 * - Showcase website only (isTrackedPath, an allowlist): the app, the
 *   auth pages, the patient plan links and /qr never load a tag.
 * - With "consent required" on (the default), nothing loads before the
 *   visitor accepts the cookie banner; either choice is kept 6 months.
 * - Intent clicks (events.ts) and an accepted booking request are sent
 *   as named events, only once the tags are loaded.
 * - Leaving the public site for a private page once tags are loaded is a
 *   full page load (link clicks) or a reload (script navigation), so the
 *   vendors' scripts never run on an app URL.
 */
export function MarketingTagsLoader() {
  const pathname = usePathname() ?? '/';
  const tracked = isTrackedPath(pathname);
  const [settings, setSettings] = useState<{ tags: MarketingTags; consentRequired: boolean } | null>(null);
  const [bannerOpen, setBannerOpen] = useState(false);
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => UNKNOWN);
  const consent: ConsentChoice | null | undefined = raw === UNKNOWN ? undefined : parseConsent(raw);
  const loadedRef = useRef(false);
  const lastPathRef = useRef(pathname);

  // Fetch once, and only from a public page.
  const wantSettings = tracked && settings === null;
  useEffect(() => {
    if (!wantSettings) return;
    let alive = true;
    fetchPublicMarketingSettings()
      .then((data) => {
        if (alive) setSettings({ tags: safeTags(data.tags), consentRequired: data.consentRequired !== false });
      })
      .catch(() => {
        if (alive) setSettings({ tags: {}, consentRequired: true });
      });
    return () => {
      alive = false;
    };
  }, [wantSettings]);

  const hasTags = !!settings && Object.keys(settings.tags).length > 0;
  const needsConsent = hasTags && settings.consentRequired;
  const allowed = hasTags && (!settings.consentRequired || consent === 'granted');

  // The footer « Cookies » link exists only while there is a choice to change.
  useEffect(() => {
    setCookieBannerAvailable(tracked && needsConsent);
  }, [tracked, needsConsent]);

  useEffect(() => {
    const reopen = () => setBannerOpen(true);
    window.addEventListener(CONSENT_REOPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_REOPEN_EVENT, reopen);
  }, []);

  // Load the tags (once per page load).
  useEffect(() => {
    if (!tracked || !allowed || loadedRef.current || !settings) return;
    loadedRef.current = injectTags(settings.tags);
    lastPathRef.current = pathname;
  }, [tracked, allowed, settings, pathname]);

  // Page views of client-side navigations; a reload on the way to a private page.
  useEffect(() => {
    if (!loadedRef.current || pathname === lastPathRef.current) return;
    lastPathRef.current = pathname;
    if (!isTrackedPath(pathname)) {
      window.location.reload();
      return;
    }
    if (settings) trackPageView(settings.tags);
  }, [pathname, settings]);

  // Clicks: intent events, and links into the app become full page loads
  // once a tag is in the page.
  useEffect(() => {
    if (!allowed || !settings) return;
    const onClick = (event: MouseEvent) => {
      if (!loadedRef.current || event.defaultPrevented || event.button !== 0) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      const intent = isTrackedPath(window.location.pathname)
        ? eventForHref(anchor.href, window.location.href)
        : null;
      if (intent) trackEvent(settings.tags, intent);
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (anchor.target && anchor.target !== '_self') return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || isTrackedPath(url.pathname)) return;
      event.preventDefault();
      if (intent) window.setTimeout(() => window.location.assign(url.href), EVENT_FLUSH_MS);
      else window.location.assign(url.href);
    };
    const onBooking = () => {
      if (loadedRef.current) trackEvent(settings.tags, 'booking_sent');
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener(BOOKING_SENT_EVENT, onBooking);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener(BOOKING_SENT_EVENT, onBooking);
    };
  }, [allowed, settings]);

  const choose = (choice: ConsentChoice) => {
    writeConsent(choice);
    setBannerOpen(false);
    // Withdrawn after the tags ran: they stay in memory until the next
    // load, so load the page again without them.
    if (choice === 'denied' && loadedRef.current) window.location.reload();
  };

  const showBanner = tracked && needsConsent && consent !== undefined && (consent === null || bannerOpen);

  return showBanner ? <CookieBanner pathname={pathname} onChoose={choose} /> : null;
}
