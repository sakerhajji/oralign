/**
 * Marketing integrations of the public site (Paramètres → Marketing).
 * Mirrors oralign-backend/src/marketing/marketing-providers.ts: same keys,
 * same ID patterns (the backend checks them on write and on read; the
 * form checks them as you type; load-tags.ts checks them once more before
 * an ID goes into a <script>).
 */
export const MARKETING_PROVIDERS = {
  googleTagManager: { pattern: /^GTM-[A-Z0-9]{4,12}$/, upper: true, example: 'GTM-ABC1234' },
  googleAnalytics: { pattern: /^G-[A-Z0-9]{4,15}$/, upper: true, example: 'G-ABC123XYZ9' },
  googleAds: { pattern: /^AW-\d{6,15}$/, upper: true, example: 'AW-123456789' },
  metaPixel: { pattern: /^\d{10,20}$/, upper: false, example: '123456789012345' },
  tiktokPixel: { pattern: /^[A-Z0-9]{10,30}$/, upper: true, example: 'C4ABCDEFGHIJKLMNOPQR' },
  openaiPixel: { pattern: /^[A-Za-z0-9_-]{6,64}$/, upper: false, example: 'Ads Manager → Conversions' },
  linkedinInsight: { pattern: /^\d{4,12}$/, upper: false, example: '1234567' },
  microsoftAds: { pattern: /^\d{5,12}$/, upper: false, example: '187654321' },
  microsoftClarity: { pattern: /^[a-z0-9]{6,20}$/, upper: false, example: 'abcd1234ef' },
  snapchatPixel: {
    pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    upper: false,
    example: '1a2b3c4d-1234-4abc-9def-0123456789ab',
  },
  pinterestTag: { pattern: /^\d{10,16}$/, upper: false, example: '2612345678901' },
  xPixel: { pattern: /^[a-z0-9]{4,12}$/, upper: false, example: 'o1abc' },
  hotjar: { pattern: /^\d{5,10}$/, upper: false, example: '3456789' },
  cloudflareAnalytics: {
    pattern: /^[a-f0-9]{32}$/,
    upper: false,
    example: '0123456789abcdef0123456789abcdef',
  },
} as const;

export type MarketingProvider = keyof typeof MARKETING_PROVIDERS;

export const MARKETING_PROVIDER_KEYS = Object.keys(MARKETING_PROVIDERS) as MarketingProvider[];

/** The form's sections, in the order an advertiser thinks of them. */
export const MARKETING_GROUPS: { key: 'google' | 'social' | 'other' | 'audience'; providers: MarketingProvider[] }[] = [
  { key: 'google', providers: ['googleTagManager', 'googleAnalytics', 'googleAds'] },
  { key: 'social', providers: ['metaPixel', 'tiktokPixel', 'snapchatPixel', 'pinterestTag', 'xPixel', 'linkedinInsight'] },
  { key: 'other', providers: ['openaiPixel', 'microsoftAds'] },
  { key: 'audience', providers: ['microsoftClarity', 'hotjar', 'cloudflareAnalytics'] },
];

export interface MarketingIntegration {
  id: string;
  enabled: boolean;
}

export type MarketingIntegrations = Record<MarketingProvider, MarketingIntegration>;

export function normalizeTagId(provider: MarketingProvider, raw: string): string {
  const trimmed = raw.trim();
  if (MARKETING_PROVIDERS[provider].upper) return trimmed.toUpperCase();
  return provider === 'openaiPixel' ? trimmed : trimmed.toLowerCase();
}

export function isValidTagId(provider: MarketingProvider, id: string): boolean {
  return MARKETING_PROVIDERS[provider].pattern.test(id);
}

/** Enabled tag IDs by provider, as the public endpoint serves them. */
export type MarketingTags = Partial<Record<MarketingProvider, string>>;

/** Keeps only IDs that match their provider's pattern (they go into a <script>). */
export function safeTags(tags: unknown): MarketingTags {
  const safe: MarketingTags = {};
  if (!tags || typeof tags !== 'object') return safe;
  for (const provider of MARKETING_PROVIDER_KEYS) {
    const id = (tags as Record<string, unknown>)[provider];
    if (typeof id === 'string' && isValidTagId(provider, id)) safe[provider] = id;
  }
  return safe;
}

/**
 * The showcase website is the only place a tag ever loads (owner's rule):
 * a page is tracked when its first path segment is a showcase page. An
 * allowlist, so a new app route can never pick up a pixel by mistake.
 * Not tracked: the signed-in app, the auth pages, the patient plan links,
 * the printed-QR welcome (/qr), the error pages (a pixel reports the full
 * URL, which can carry a token, an e-mail or a patient's plan).
 *
 * Keep in step with src/app/(showcase) and the /en, /ar trees: the test
 * in consent.test.mjs fails when a showcase folder is missing here.
 */
export const SHOWCASE_SEGMENTS: readonly string[] = [
  'aligneurs-adolescents',
  'blog',
  'cas',
  'communaute',
  'conditions-utilisation',
  'conditions-vente',
  'contact',
  'guide',
  'mentions-legales',
  'oralign-ou-invisalign',
  'politique-confidentialite',
  'praticiens',
  'prix',
  'qui-sommes-nous',
  'reclamations-remboursements',
  'shop',
  'trouver-un-praticien',
  // The English and Arabic trees (app/[lang]).
  'en',
  'ar',
];

export function isTrackedPath(pathname: string): boolean {
  const first = pathname.toLowerCase().split(/[?#]/, 1)[0].split('/').filter(Boolean)[0];
  return first === undefined || SHOWCASE_SEGMENTS.includes(first);
}
