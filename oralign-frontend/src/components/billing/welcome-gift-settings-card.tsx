'use client';

import { useId } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  RULE_OFF,
  RULE_ON,
  SettingsSwitchRow,
} from '@/components/billing/settings-switch-row';
import { useSetWelcomeGiftEnabled } from '@/lib/hooks/use-company-billing';
import { useT } from '@/lib/i18n/lang-context';
import { cn } from '@/lib/utils';
import type { CompanyBillingSettings } from '@/lib/types';

/**
 * "Cadeau Oralign" — the master on/off of the welcome gift, at the top of
 * the billing settings. The switch saves on its own, at once (optimistic,
 * rolled back if the server refuses), independently of the form's Save
 * button: it sends only `welcomeGiftEnabled`. Its help line says so
 * (« Enregistré immédiatement », then « Enregistrement… » while it saves).
 * Per-practitioner control lives in Users → practitioner profile.
 */
export function WelcomeGiftSettingsCard({
  settings,
}: {
  /** The saved settings row; null while none exists yet. */
  settings: CompanyBillingSettings | null;
}) {
  const { t } = useT();
  const setEnabled = useSetWelcomeGiftEnabled();
  const switchId = useId();
  const descriptionId = useId();
  const statusId = useId();

  // The cached row (patched optimistically by the mutation) is the switch's
  // only source of truth. An API without the column counts as on, like the
  // backend default.
  const enabled = settings?.welcomeGiftEnabled ?? true;
  // A toggle alone cannot create the row: that needs the company name.
  const canToggle = settings !== null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base font-semibold">
          <h2>{t('settingsDesk.gift.title')}</h2>
          <Badge variant="outline" className={cn(enabled ? RULE_ON : RULE_OFF)}>
            {enabled ? t('settingsDesk.gift.statusOn') : t('settingsDesk.gift.statusOff')}
          </Badge>
        </CardTitle>
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {t('settingsDesk.gift.description')}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>{t('settingsDesk.gift.offNote')}</p>
          <p>
            {t('settingsDesk.gift.manageDoctors')}{' '}
            <Link
              href="/dashboard/users"
              className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
            >
              {t('settingsDesk.gift.openUsers')}
            </Link>
          </p>
          {!canToggle && (
            <p className="text-amber-700 dark:text-amber-400">
              {t('settingsDesk.gift.needsSettings')}
            </p>
          )}
        </div>

        <SettingsSwitchRow
          id={switchId}
          label={t('settingsDesk.gift.switchLabel')}
          help={
            setEnabled.isPending ? (
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                {t('settingsDesk.gift.saving')}
              </span>
            ) : (
              t('settingsDesk.gift.instantHint')
            )
          }
          helpId={statusId}
          helpLive
          nameIsLabel
          describedBy={descriptionId}
          checked={enabled}
          disabled={!canToggle || setEnabled.isPending}
          onCheckedChange={(checked) => setEnabled.mutate(checked)}
        />
      </CardContent>
    </Card>
  );
}
