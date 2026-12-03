'use client';

import { useId } from 'react';
import { FilePen } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          <FilePen className="h-4 w-4 text-primary" aria-hidden />
          {t('settingsDesk.draftReminders.title')}
          <Badge
            variant="outline"
            className={cn(
              savedEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                : 'text-muted-foreground',
            )}
          >
            {savedEnabled
              ? t('settingsDesk.draftReminders.statusOn')
              : t('settingsDesk.draftReminders.statusOff')}
          </Badge>
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          {t('settingsDesk.draftReminders.description')}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t('settingsDesk.draftReminders.effects')}
        </p>

        <div className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:p-4">
          <Label
            htmlFor={switchId}
            className="flex min-h-12 flex-1 cursor-pointer flex-col items-start justify-center gap-0.5 leading-snug pointer-fine:min-h-0"
          >
            <span className="font-medium">{t('settingsDesk.draftReminders.switchLabel')}</span>
            <span id={helpId} className="text-xs font-normal text-muted-foreground">
              {t('settingsDesk.draftReminders.help')}
            </span>
          </Label>
          <Switch
            id={switchId}
            checked={enabled}
            onCheckedChange={onEnabledChange}
            aria-describedby={helpId}
          />
        </div>
      </CardContent>
    </Card>
  );
}
