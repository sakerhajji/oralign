'use client';

import { useSyncExternalStore } from 'react';
import {
  isCookieBannerAvailable,
  openCookiePreferences,
  subscribeConsent,
} from '@/lib/marketing/consent';
import { COOKIE_COPY } from './cookie-banner';

/**
 * Footer « Cookies »: reopens the banner so a visitor can change their
 * mind. Shown only while the site has tags behind a consent banner.
 */
export function CookiePreferencesLink({
  lang,
  className,
  style,
}: {
  lang: 'fr' | 'en' | 'ar';
  className?: string;
  style?: React.CSSProperties;
}) {
  const available = useSyncExternalStore(subscribeConsent, isCookieBannerAvailable, () => false);
  if (!available) return null;
  return (
    <button type="button" onClick={openCookiePreferences} className={className} style={style}>
      {COOKIE_COPY[lang].manage}
    </button>
  );
}
