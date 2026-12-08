import apiClient from './client';
import type {
  BankDetails,
  BillingSettingsHistoryPage,
  CompanyBillingSettings,
  LegalInfo,
  UpsertCompanyBillingSettingsDto,
} from '@/lib/types';

/**
 * Admin-only API client for the singleton company-billing-settings row.
 * Endpoints are gated server-side; the frontend hides the navigation
 * link from non-admin roles for affordance only — RBAC is enforced by
 * the backend regardless.
 */

/**
 * Doctor-facing projection of the singleton settings row. Read via
 * `/company-billing-settings/public-defaults`, callable by dentist +
 * admin. Includes the bank-transfer details on purpose — they're the
 * money's destination, so payers need them.
 *
 * `bankDetails` is `null` until the admin saves it under
 * /account/billing-settings, and the backend collapses an empty `{}`
 * shape to null so the UI doesn't have to guard for blank strings.
 */
export interface BillingPublicDefaults {
  defaultTreatmentFee: number;
  defaultCurrency: string;
  /**
   * Prices are HT (owner decision 2026-12-03): this rate is ADDED to every
   * price at payment, per component (TTC = HT + TVA, lib/billing/tax-split).
   */
  defaultTvaRate: number;
  /** Droit de timbre ADDED to every payment (each payment has its own facture). */
  stampDuty: number;
  /** Retenue à la source (%) the practitioner may apply when paying. */
  withholdingRate: number;
  /**
   * Master switch of the retenue (spec §4): off, it is never offered and
   * the server refuses it (400 WITHHOLDING_DISABLED). Absent on an older
   * API = off.
   */
  withholdingEnabled?: boolean;
  /**
   * Base (TTC, stamp excluded) a payment must reach for the retenue to be
   * offered (400 WITHHOLDING_BELOW_THRESHOLD below it); null when nothing
   * is configured.
   */
  withholdingThreshold?: number | null;
  /** CBCT paid supplement — drives the price note in the order wizard
   *  and the breakdown in the treatment-fee payment dialog. */
  cbctSupplementEnabled: boolean;
  cbctSupplementFee: number;
  /** Beyond-the-pack tariffs (grille 2026); 0 = not configured. */
  refinementTwoArchesFee: number;
  refinementSingleArchFee: number;
  replacementAlignerFee: number;
  retainersFee: number;
  /**
   * Transfer template, HT, per tray and per arch (grille 2026); 0 = not
   * configured. Prefills a transfer-template request's price.
   */
  transferTemplateFee: number;
  /** The same with the TVA added (server-computed); absent on an older API. */
  transferTemplateFeeTtc?: number;
  companyName: string | null;
  companyAddress: string | null;
  companyCity: string | null;
  bankDetails: BankDetails | null;
}

export const companyBillingService = {
  /** Returns null when the admin hasn't saved anything yet. */
  get: async (): Promise<CompanyBillingSettings | null> => {
    const res = await apiClient.get<CompanyBillingSettings | null>(
      '/admin/company-billing-settings',
    );
    return res.data;
  },

  /**
   * Doctor-safe "public defaults" projection — returns ONLY the
   * treatment fee + currency from the singleton settings row. Hits
   * a different controller (`/company-billing-settings/...`, NOT
   * the admin one above) and is callable by `dentist` + admin roles.
   * Used by the treatment-fee payment dialog so the doctor sees the
   * same amount the admin configured under /account/billing-settings.
   */
  getPublicDefaults: async (): Promise<BillingPublicDefaults> => {
    const res = await apiClient.get<BillingPublicDefaults>(
      '/company-billing-settings/public-defaults',
    );
    return res.data;
  },

  /**
   * PUBLIC (no-auth) legal identity — powers the compliance pages
   * (mentions légales, qui sommes-nous, conditions de vente,
   * réclamations) and the dashboard help page. Same source of truth the
   * admin manages at /account/billing-settings; every field may be null
   * until it's filled in, so callers render "à compléter" placeholders.
   */
  getLegalInfo: async (): Promise<LegalInfo> => {
    const res = await apiClient.get<LegalInfo>(
      '/company-billing-settings/legal-info',
    );
    return res.data;
  },

  /**
   * The journal of the fiscal and rollout settings (retenue, stamp, TVA,
   * inactivity rule), newest first. Admin only.
   */
  getHistory: async (
    page = 1,
    limit = 20,
  ): Promise<BillingSettingsHistoryPage> => {
    const res = await apiClient.get<BillingSettingsHistoryPage>(
      '/admin/company-billing-settings/history',
      { params: { page, limit } },
    );
    return res.data;
  },

  upsert: async (
    dto: UpsertCompanyBillingSettingsDto,
  ): Promise<CompanyBillingSettings> => {
    const res = await apiClient.put<CompanyBillingSettings>(
      '/admin/company-billing-settings',
      dto,
    );
    return res.data;
  },

  uploadLogo: async (file: File): Promise<CompanyBillingSettings> => {
    const form = new FormData();
    form.append('file', file);
    const res = await apiClient.post<CompanyBillingSettings>(
      '/admin/company-billing-settings/logo',
      form,
      // No manual Content-Type — axios sets the boundary itself.
    );
    return res.data;
  },

  deleteLogo: async (): Promise<CompanyBillingSettings | null> => {
    const res = await apiClient.delete<CompanyBillingSettings | null>(
      '/admin/company-billing-settings/logo',
    );
    return res.data;
  },

  /**
   * Resolve a stored relative path (e.g. "company-logos/<uuid>.png") to
   * the absolute URL the browser can fetch. The backend serves uploads
   * under `/uploads/...` via the existing ServeStaticModule.
   */
  resolveLogoUrl: (relativePath: string | null | undefined): string | null => {
    if (!relativePath) return null;
    const base =
      process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
    const origin = base.replace(/\/api\/?$/, '');
    const cleaned = relativePath.replace(/^\/+/, '');
    return `${origin}/uploads/${cleaned}`;
  },
};

// Receipts (payment and treatment-fee proofs) have no public URL: they are
// read only through the authenticated streams (GET payments/:id/proof,
// GET orders/:id/treatment-fee/proof). The old resolveUploadUrl helper
// that built /uploads/... links for them was removed with its last caller.
