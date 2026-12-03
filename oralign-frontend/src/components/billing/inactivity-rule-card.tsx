'use client';

import { useId } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SettingsField } from '@/components/billing/settings-field';
import {
  RULE_OFF,
  RULE_ON,
  RuleDetails,
  SettingsSwitchRow,
} from '@/components/billing/settings-switch-row';
import { useT } from '@/lib/i18n/lang-context';
import { cn } from '@/lib/utils';

/**
 * "Inactivité des praticiens" in the billing settings (spec §5): the
 * rollout switch of the daily sweep and the period in calendar months,
 * saved with the form. It spells out what a deactivation does and does not
 * do (folded under « Comment la règle s'applique »), and that the first
 * run only warns. The sweep itself lives in the backend's users/activity
 * module.
 */
export function InactivityRuleCard({
  savedEnabled,
  enabled,
  onEnabledChange,
  months,
  onMonthsChange,
  monthsError,
}: {
  /** The switch as saved: whether the sweep runs right now. */
  savedEnabled: boolean;
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  months: string;
  onMonthsChange: (name: 'inactivityMonths', value: string) => void;
  monthsError?: string;
}) {
  const { t } = useT();
  const switchId = useId();
  const helpId = useId();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base font-semibold">
          {t('settingsDesk.inactivity.title')}
          <Badge variant="outline" className={cn(savedEnabled ? RULE_ON : RULE_OFF)}>
            {savedEnabled
              ? t('settingsDesk.inactivity.statusOn')
              : t('settingsDesk.inactivity.statusOff')}
          </Badge>
        </CardTitle>
        <p className="text-sm text-muted-foreground">{t('settingsDesk.inactivity.description')}</p>
      </CardHeader>
      <CardContent className="space-y-4">
        <RuleDetails>{t('settingsDesk.inactivity.effects')}</RuleDetails>

        <SettingsSwitchRow
          id={switchId}
          label={t('settingsDesk.inactivity.switchLabel')}
          help={t('settingsDesk.inactivity.firstRunNote')}
          helpId={helpId}
          checked={enabled}
          onCheckedChange={onEnabledChange}
        />

        <SettingsField
          name="inactivityMonths"
          label={t('settingsDesk.inactivity.monthsLabel')}
          value={months}
          inputMode="numeric"
          onValueChange={onMonthsChange}
          placeholder="6"
          helper={t('settingsDesk.inactivity.monthsHelp')}
          error={monthsError}
          numeric
          className="sm:max-w-xs"
        />
      </CardContent>
    </Card>
  );
}
