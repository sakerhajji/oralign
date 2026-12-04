'use client';

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import {
  companyBillingService,
  type BillingPublicDefaults,
} from '@/lib/api/company-billing.service';
import { extractApiErrorMessage } from '@/lib/api/error';
import { inactivityRuleChanged } from '@/lib/billing/billing-settings-rules';
import { useT } from '@/lib/i18n/lang-context';
import { dashboardKeys } from './use-dashboard';
import { userKeys } from './use-users';
import type {
  BillingSettingsHistoryPage,
  CompanyBillingSettings,
  LegalInfo,
  UpsertCompanyBillingSettingsDto,
} from '@/lib/types';

export const companyBillingKeys = {
  all: ['company-billing'] as const,
  active: () => [...companyBillingKeys.all, 'active'] as const,
  publicDefaults: () => [...companyBillingKeys.all, 'public-defaults'] as const,
  legalInfo: () => [...companyBillingKeys.all, 'legal-info'] as const,
  history: () => [...companyBillingKeys.all, 'history'] as const,
  historyPage: (page: number, limit: number) =>
    [...companyBillingKeys.history(), page, limit] as const,
};

/**
 * The journal of the fiscal and rollout settings (admin only), one page.
 * The previous page stays on screen while the next one loads; a settings
 * save refreshes it.
 */
export function useBillingSettingsHistory(
  page = 1,
  limit = 20,
  enabled = true,
): UseQueryResult<BillingSettingsHistoryPage, Error> {
  return useQuery({
    queryKey: companyBillingKeys.historyPage(page, limit),
    queryFn: () => companyBillingService.getHistory(page, limit),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60,
    refetchOnWindowFocus: false,
  });
}

/** Read the singleton settings row (or null if not configured yet). */
export function useCompanyBilling(
  enabled = true,
): UseQueryResult<CompanyBillingSettings | null, Error> {
  return useQuery({
    queryKey: companyBillingKeys.active(),
    queryFn: () => companyBillingService.get(),
    enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });
}

/**
 * Read the doctor-safe public defaults (treatment fee + currency)
 * from the singleton settings row. Hits a separate role-aware
 * controller (`/company-billing-settings/public-defaults`) so the
 * dentist role gets the value without needing admin permissions for
 * the full settings record.
 *
 * Used by the treatment-fee payment dialog so the modal always shows
 * the value the admin set under /account/billing-settings, regardless
 * of who's looking at the dialog.
 */
export function useBillingPublicDefaults(
  enabled = true,
): UseQueryResult<BillingPublicDefaults, Error> {
  return useQuery({
    queryKey: companyBillingKeys.publicDefaults(),
    queryFn: () => companyBillingService.getPublicDefaults(),
    enabled,
    // Treatment fee changes rarely — settings page edits invalidate
    // the cache, so a 5-minute stale window is safe and avoids hitting
    // the endpoint on every dialog open.
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });
}

/**
 * The TVA rate (%) added to every HT price at payment (owner decision
 * 2026-12-03: catalogue and settings prices are HT), from the public
 * defaults; null until they answer, so no screen previews a TTC at a
 * wrong rate.
 */
export function useTvaRate(enabled = true): number | null {
  const { data } = useBillingPublicDefaults(enabled);
  const rate = Number(data?.defaultTvaRate);
  return data && Number.isFinite(rate) && rate >= 0 ? rate : null;
}

/**
 * Read the PUBLIC legal identity (mentions légales) — company name,
 * legal form, tax id, RC, address, contact, hosting, domain, currency.
 * Backs the dashboard help page. The showcase compliance pages fetch the
 * same endpoint server-side (see `(showcase)/_lib/legal-info.ts`) so the
 * legal content is fully server-rendered for the payment provider's
 * review + SEO. No auth needed.
 */
export function useLegalInfo(
  enabled = true,
): UseQueryResult<LegalInfo, Error> {
  return useQuery({
    queryKey: companyBillingKeys.legalInfo(),
    queryFn: () => companyBillingService.getLegalInfo(),
    enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });
}

export function useUpsertCompanyBilling(): UseMutationResult<
  CompanyBillingSettings,
  Error,
  UpsertCompanyBillingSettingsDto
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (dto) => companyBillingService.upsert(dto),
    onSuccess: (saved) => {
      const previous = queryClient.getQueryData<CompanyBillingSettings>(
        companyBillingKeys.active(),
      );
      queryClient.setQueryData(companyBillingKeys.active(), saved);
      // The inactivity rule (switch or months) changed: every practitioner's
      // activity on the users desk (status, deadline, « Règle désactivée »,
      // the « Avertis » filter) was computed under the old one.
      if (inactivityRuleChanged(previous, saved)) {
        void queryClient.invalidateQueries({ queryKey: userKeys.lists() });
        void queryClient.invalidateQueries({ queryKey: userKeys.deletedLists() });
        void queryClient.invalidateQueries({ queryKey: userKeys.details() });
        void queryClient.invalidateQueries({ queryKey: userKeys.stats() });
        void queryClient.invalidateQueries({ queryKey: dashboardKeys.adminSidebarBadges() });
      }
      // Bust the doctor-facing public-defaults cache so the next
      // payment dialog opens with the fresh fee instead of the
      // stale one we cached for 5 min.
      queryClient.invalidateQueries({
        queryKey: companyBillingKeys.publicDefaults(),
      });
      // Same for the public legal-info projection powering the
      // compliance pages + dashboard help page.
      queryClient.invalidateQueries({
        queryKey: companyBillingKeys.legalInfo(),
      });
      // A rules change (retenue, stamp, TVA, inactivity) adds history rows.
      queryClient.invalidateQueries({
        queryKey: companyBillingKeys.history(),
      });
      toast.success(t('toasts.companyBilling.settingsSaved'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

/**
 * Instant on/off of the Oralign gift (`welcomeGiftEnabled`), independent of
 * the billing form's Save button. Sends ONLY that field — the backend keeps
 * every omitted field of the existing row — flips the cached row at once
 * (the switch never waits for the network) and puts it back if the server
 * refuses. Needs the settings row to exist: creating it requires a company
 * name, which the form's Save provides.
 */
export function useSetWelcomeGiftEnabled(): UseMutationResult<
  CompanyBillingSettings,
  Error,
  boolean,
  { previous: CompanyBillingSettings | null | undefined }
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (enabled) =>
      companyBillingService.upsert({ welcomeGiftEnabled: enabled }),
    onMutate: async (enabled) => {
      // A refetch landing mid-toggle would paint the old value back.
      await queryClient.cancelQueries({ queryKey: companyBillingKeys.active() });
      const previous = queryClient.getQueryData<CompanyBillingSettings | null>(
        companyBillingKeys.active(),
      );
      if (previous) {
        queryClient.setQueryData<CompanyBillingSettings>(
          companyBillingKeys.active(),
          { ...previous, welcomeGiftEnabled: enabled },
        );
      }
      return { previous };
    },
    onError: (err, _enabled, context) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(companyBillingKeys.active(), context.previous);
      }
      toast.error(extractApiErrorMessage(err));
    },
    onSuccess: (saved) => {
      queryClient.setQueryData(companyBillingKeys.active(), saved);
      toast.success(
        t(
          saved.welcomeGiftEnabled === false
            ? 'settingsDesk.gift.savedOff'
            : 'settingsDesk.gift.savedOn',
        ),
      );
    },
  });
}

export function useUploadCompanyLogo(): UseMutationResult<
  CompanyBillingSettings,
  Error,
  File
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (file) => companyBillingService.uploadLogo(file),
    onSuccess: (saved) => {
      queryClient.setQueryData(companyBillingKeys.active(), saved);
      toast.success(t('toasts.companyBilling.logoUploaded'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}

export function useDeleteCompanyLogo(): UseMutationResult<
  CompanyBillingSettings | null,
  Error,
  void
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: () => companyBillingService.deleteLogo(),
    onSuccess: (saved) => {
      queryClient.setQueryData(companyBillingKeys.active(), saved);
      toast.success(t('toasts.companyBilling.logoRemoved'));
    },
    onError: (err) => toast.error(extractApiErrorMessage(err)),
  });
}
