import apiClient from './client';
import type { MarketingIntegrations, MarketingProvider } from '@/lib/marketing/providers';

export interface MarketingSettings {
  integrations: MarketingIntegrations;
  /** Load the tags only after the visitor accepts the cookie banner. */
  consentRequired: boolean;
  updatedAt: string | null;
}

export interface PublicMarketingSettings {
  tags: Partial<Record<MarketingProvider, string>>;
  consentRequired: boolean;
}

/** errorCode of a PUT with an ID that does not match its pattern. */
export const MARKETING_INVALID_TAGS = 'MARKETING_INVALID_TAGS';

export const marketingService = {
  async get(): Promise<MarketingSettings> {
    const res = await apiClient.get<MarketingSettings>('/admin/marketing-settings');
    return res.data;
  },
  async update(body: Pick<MarketingSettings, 'integrations' | 'consentRequired'>): Promise<MarketingSettings> {
    const res = await apiClient.put<MarketingSettings>('/admin/marketing-settings', body);
    return res.data;
  },
};

/**
 * The public site's read, outside apiClient on purpose: an anonymous
 * visitor's request, no token, no refresh logic, browser-cacheable.
 */
export async function fetchPublicMarketingSettings(): Promise<PublicMarketingSettings> {
  const base = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api').replace(/\/$/, '');
  const res = await fetch(`${base}/marketing-settings/public`, { credentials: 'omit' });
  if (!res.ok) throw new Error(`marketing settings: HTTP ${res.status}`);
  return (await res.json()) as PublicMarketingSettings;
}
