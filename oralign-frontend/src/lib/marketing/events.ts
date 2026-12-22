/**
 * What the public site measures beyond page views: the few clicks that
 * say someone wants a practitioner, or wants to become one. The event is
 * a name and nothing else: no form value, no phone number, no city.
 */
export type MarketingEvent =
  | 'find_practitioner'
  | 'signup_click'
  | 'whatsapp_click'
  | 'call_click'
  | 'booking_sent';

/** Fired on window by the booking form once the request is accepted. */
export const BOOKING_SENT_EVENT = 'oralign:booking-sent';

const FINDER = /^\/(trouver-un-praticien|(en|ar)\/find-a-practitioner)\/?$/;

/** The event a clicked link stands for, or null for an ordinary link. */
export function eventForHref(href: string, base: string): MarketingEvent | null {
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  if (url.protocol === 'tel:') return 'call_click';
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.hostname === 'wa.me' || url.hostname === 'api.whatsapp.com') return 'whatsapp_click';
  if (url.origin !== new URL(base).origin) return null;
  if (url.pathname === '/signup') return 'signup_click';
  if (FINDER.test(url.pathname)) return 'find_practitioner';
  return null;
}
