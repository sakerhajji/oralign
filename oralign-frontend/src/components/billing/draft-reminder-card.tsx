'use client';

import { useId } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  RULE_OFF,
  RULE_ON,
  RuleDetails,
  SettingsSwitchRow,
} from '@/components/billing/settings-switch-row';
import { useT } from '@/lib/i18n/lang-context';
import { cn } from '@/lib/utils';

/**
 * "Rappels de brouillons" in the billing settings: the switch of the hourly
 * sweep that reminds a practitioner of a draft left untouched (e-mail and
 * in-app, after 3 days then 7, 2 at most per draft), saved with the form
 * and journaled like the other rules. The sweep itself lives in the
 * backend's orders/draft-reminders module.
 */
export function DraftReminderCard({
  savedEnabled,
  enabled,
  onEnabledChange,
}: {
  /** The switch as saved: whether reminders go out right now. */
  savedEnabled: boolean;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
}) {
  const { t } = useT();
  const switchId = useId();
  const helpId = useId();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base font-semibold">
          {t('settingsDesk.draftReminders.title')}
          <Badge variant="outline" className={cn(savedEnabled ? RULE_ON : RULE_OFF)}>
            {savedEnabled
              ? t('settingsDesk.draftReminders.statusOn')
              : t('settingsDesk.draftReminders.statusOff')}
          </Badge>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {t('settingsDesk.draftReminders.description')}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <RuleDetails>{t('settingsDesk.draftReminders.effects')}</RuleDetails>

        <SettingsSwitchRow
          id={switchId}
          label={t('settingsDesk.draftReminders.switchLabel')}
          help={t('settingsDesk.draftReminders.help')}
          helpId={helpId}
          checked={enabled}
          onCheckedChange={onEnabledChange}
        />
      </CardContent>
    </Card>
  );
}
