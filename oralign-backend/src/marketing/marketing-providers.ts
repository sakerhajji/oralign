/**
 * Marketing integrations the public site can load (owner request
 * 2026-12-15: Google Ads, Meta Pixel, Google Analytics, TikTok, the
 * ChatGPT ads pixel, "anything digital marketing").
 *
 * Each one is configured by its tag ID alone, never by free HTML: the
 * site builds the vendor's official snippet around the ID, so the ID
 * must match a strict pattern (it ends up inside a <script>). The same
 * list lives in the frontend (src/lib/marketing/providers.ts); keep the
 * keys and patterns in step.
 */
export const MARKETING_PROVIDERS = {
  googleTagManager: { pattern: /^GTM-[A-Z0-9]{4,12}$/, upper: true },
  googleAnalytics: { pattern: /^G-[A-Z0-9]{4,15}$/, upper: true },
  googleAds: { pattern: /^AW-\d{6,15}$/, upper: true },
  metaPixel: { pattern: /^\d{10,20}$/, upper: false },
  tiktokPixel: { pattern: /^[A-Z0-9]{10,30}$/, upper: true },
  // OpenAI publishes no ID format (the ID comes from Ads Manager →
  // Conversions): letters, digits, - and _ only.
  openaiPixel: { pattern: /^[A-Za-z0-9_-]{6,64}$/, upper: false },
  linkedinInsight: { pattern: /^\d{4,12}$/, upper: false },
  microsoftAds: { pattern: /^\d{5,12}$/, upper: false },
  microsoftClarity: { pattern: /^[a-z0-9]{6,20}$/, upper: false },
  snapchatPixel: {
    pattern: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    upper: false,
  },
  pinterestTag: { pattern: /^\d{10,16}$/, upper: false },
  xPixel: { pattern: /^[a-z0-9]{4,12}$/, upper: false },
  hotjar: { pattern: /^\d{5,10}$/, upper: false },
  cloudflareAnalytics: { pattern: /^[a-f0-9]{32}$/, upper: false },
} as const;

export type MarketingProvider = keyof typeof MARKETING_PROVIDERS;

export const MARKETING_PROVIDER_KEYS = Object.keys(
  MARKETING_PROVIDERS,
) as MarketingProvider[];

export interface MarketingIntegration {
  id: string;
  enabled: boolean;
}

export type MarketingIntegrations = Record<
  MarketingProvider,
  MarketingIntegration
>;

/** Every provider, off and empty: the shape before the first save. */
export function emptyIntegrations(): MarketingIntegrations {
  return Object.fromEntries(
    MARKETING_PROVIDER_KEYS.map((key) => [key, { id: '', enabled: false }]),
  ) as MarketingIntegrations;
}

export function normalizeTagId(
  provider: MarketingProvider,
  raw: string,
): string {
  const trimmed = raw.trim();
  if (MARKETING_PROVIDERS[provider].upper) return trimmed.toUpperCase();
  // Snapchat UUIDs and Clarity / X / Cloudflare IDs are lower case.
  return provider === 'openaiPixel' ? trimmed : trimmed.toLowerCase();
}

export function isValidTagId(provider: MarketingProvider, id: string): boolean {
  return MARKETING_PROVIDERS[provider].pattern.test(id);
}

/** A rejected integration: which one, and why (for the 400's details). */
export interface MarketingIntegrationError {
  provider: string;
  reason: 'unknown_provider' | 'bad_shape' | 'invalid_id' | 'missing_id';
}

/**
 * Checks and normalises what the admin sent. Every provider comes back
 * (missing ones off and empty); unknown keys, wrong shapes, IDs that do
 * not match their pattern and "on without an ID" are errors.
 */
export function parseIntegrations(input: unknown): {
  integrations: MarketingIntegrations;
  errors: MarketingIntegrationError[];
} {
  const integrations = emptyIntegrations();
  const errors: MarketingIntegrationError[] = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { integrations, errors: [{ provider: '*', reason: 'bad_shape' }] };
  }
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!(key in MARKETING_PROVIDERS)) {
      errors.push({ provider: key, reason: 'unknown_provider' });
      continue;
    }
    const provider = key as MarketingProvider;
    const entry = value as Partial<MarketingIntegration> | null;
    if (
      !entry ||
      typeof entry !== 'object' ||
      typeof entry.id !== 'string' ||
      typeof entry.enabled !== 'boolean' ||
      entry.id.length > 200
    ) {
      errors.push({ provider, reason: 'bad_shape' });
      continue;
    }
    const id = normalizeTagId(provider, entry.id);
    if (id && !isValidTagId(provider, id)) {
      errors.push({ provider, reason: 'invalid_id' });
      continue;
    }
    if (entry.enabled && !id) {
      errors.push({ provider, reason: 'missing_id' });
      continue;
    }
    integrations[provider] = { id, enabled: entry.enabled };
  }
  return { integrations, errors };
}

/**
 * What the public site loads: the enabled providers with a valid ID.
 * Stored rows are checked again, so a hand-edited row cannot put
 * anything else into a page.
 */
export function publicTags(
  stored: unknown,
): Partial<Record<MarketingProvider, string>> {
  const tags: Partial<Record<MarketingProvider, string>> = {};
  if (!stored || typeof stored !== 'object') return tags;
  for (const provider of MARKETING_PROVIDER_KEYS) {
    const entry = (stored as Record<string, unknown>)[provider] as
      Partial<MarketingIntegration> | undefined;
    if (
      entry?.enabled === true &&
      typeof entry.id === 'string' &&
      isValidTagId(provider, entry.id)
    ) {
      tags[provider] = entry.id;
    }
  }
  return tags;
}

/** Stored JSON back to the full admin shape (unknown keys dropped). */
export function storedIntegrations(stored: unknown): MarketingIntegrations {
  const integrations = emptyIntegrations();
  if (!stored || typeof stored !== 'object') return integrations;
  for (const provider of MARKETING_PROVIDER_KEYS) {
    const entry = (stored as Record<string, unknown>)[provider] as
      Partial<MarketingIntegration> | undefined;
    if (
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.enabled === 'boolean'
    ) {
      integrations[provider] = { id: entry.id, enabled: entry.enabled };
    }
  }
  return integrations;
}
