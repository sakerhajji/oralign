'use client';

import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { toast } from '@/lib/toast';
import { extractApiErrorMessage } from '@/lib/api/error';
import { marketingService, type MarketingSettings } from '@/lib/api/marketing.service';
import { useT } from '@/lib/i18n/lang-context';

export const marketingKeys = {
  all: ['marketing-settings'] as const,
  admin: () => [...marketingKeys.all, 'admin'] as const,
};

/** Paramètres → Marketing (admin only). */
export function useMarketingSettings(enabled = true): UseQueryResult<MarketingSettings, Error> {
  return useQuery({
    queryKey: marketingKeys.admin(),
    queryFn: () => marketingService.get(),
    enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnWindowFocus: false,
  });
}

export function useSaveMarketingSettings(): UseMutationResult<
  MarketingSettings,
  Error,
  Pick<MarketingSettings, 'integrations' | 'consentRequired'>
> {
  const queryClient = useQueryClient();
  const { t } = useT();
  return useMutation({
    mutationFn: (body) => marketingService.update(body),
    onSuccess: (saved) => {
      queryClient.setQueryData(marketingKeys.admin(), saved);
      toast.success(t('settingsDesk.marketing.saved'));
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error));
    },
  });
}
