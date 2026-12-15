import type { Metadata } from 'next';
import { MarketingSettingsForm } from '@/components/marketing/marketing-settings-form';

export const metadata: Metadata = { title: 'Marketing' };

/**
 * Admin → Marketing: the tag IDs (Google, Meta, TikTok, OpenAI…) the
 * public site loads, and the cookie-consent switch. RBAC is enforced
 * server-side; AccountNavTabs hides the link for non-admin roles.
 */
export default function AccountMarketingPage() {
  return <MarketingSettingsForm />;
}
