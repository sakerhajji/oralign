'use client';

import { Loader2 } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { extractApiErrorMessage } from '@/lib/api';
import { useSetPublicListing } from '@/lib/hooks/use-dentist-profiles';
import { useT } from '@/lib/i18n/lang-context';
import { toast } from '@/lib/toast';

interface PublicListingSwitchProps {
  profileId: string;
  /** Stored value; undefined reads as the database default (listed). */
  isListedPublicly: boolean | undefined;
}

/**
 * The admin's switch for the public map « Trouver un praticien »: the lab
 * decides who appears there (owner decision 2026-12-12). Saved on flip.
 * Render it with `key={profileId}` so another account starts fresh.
 */
export function PublicListingSwitch({ profileId, isListedPublicly }: PublicListingSwitchProps) {
  const { t } = useT();
  const { mutate, isPending, isSuccess, variables } = useSetPublicListing();

  // The value just asked for until the refreshed account carries it; the
  // stored one otherwise, so a failed save springs back.
  const checked =
    (isPending || isSuccess) && variables
      ? variables.isListedPublicly
      : (isListedPublicly ?? true);

  const onCheckedChange = (listed: boolean) =>
    mutate(
      { id: profileId, isListedPublicly: listed },
      {
        onSuccess: () =>
          toast.success(
            t(listed ? 'usersDesk.publicListing.shownToast' : 'usersDesk.publicListing.hiddenToast'),
          ),
        onError: (error) => toast.error(extractApiErrorMessage(error)),
      },
    );

  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border p-4">
      <div className="space-y-0.5">
        <label htmlFor="public-listing" className="text-sm font-semibold">
          {t('usersDesk.publicListing.label')}
        </label>
        <p className="text-xs text-muted-foreground">{t('usersDesk.publicListing.help')}</p>
      </div>
      <div className="flex min-h-11 shrink-0 items-center gap-2">
        {isPending && (
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />
        )}
        <Switch
          id="public-listing"
          checked={checked}
          onCheckedChange={onCheckedChange}
          disabled={isPending}
        />
      </div>
    </div>
  );
}
