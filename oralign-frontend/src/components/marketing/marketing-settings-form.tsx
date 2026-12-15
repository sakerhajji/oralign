'use client';

import { useId, useState, type ReactNode } from 'react';
import { Loader2, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { SettingsSwitchRow, RULE_ON } from '@/components/billing/settings-switch-row';
import type { MarketingSettings } from '@/lib/api/marketing.service';
import { useMarketingSettings, useSaveMarketingSettings } from '@/lib/hooks/use-marketing-settings';
import { useT } from '@/lib/i18n/lang-context';
import {
  isValidTagId,
  MARKETING_GROUPS,
  MARKETING_PROVIDER_KEYS,
  MARKETING_PROVIDERS,
  normalizeTagId,
  type MarketingIntegrations,
  type MarketingProvider,
} from '@/lib/marketing/providers';
import { useAuth } from '@/lib/providers/auth-provider';
import { cn } from '@/lib/utils';
import { formatBusinessDay, formatBusinessTime } from '@/lib/utils/business-day';

// 44 px narrow, 36 px desktop, 48 px touch.
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';

type FieldError = 'invalid' | 'missing' | null;

function fieldError(provider: MarketingProvider, value: { id: string; enabled: boolean }): FieldError {
  const id = normalizeTagId(provider, value.id);
  if (id && !isValidTagId(provider, id)) return 'invalid';
  if (value.enabled && !id) return 'missing';
  return null;
}

/**
 * Admin page Paramètres → Marketing: one row per tag (name, on/off, ID)
 * grouped by vendor family, the cookie-consent switch on top, a sticky
 * save bar while there are edits.
 */
export function MarketingSettingsForm() {
  const { t } = useT();
  const { user, isAdmin } = useAuth();
  const query = useMarketingSettings(isAdmin);

  const header = (
    <header>
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('settingsDesk.marketing.title')}</h1>
      <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">{t('settingsDesk.marketing.subtitle')}</p>
    </header>
  );

  const shell = (children: ReactNode) => (
    <div className="@container/main flex w-full flex-1 flex-col gap-4 p-4 lg:p-6">
      {header}
      {children}
    </div>
  );

  if (!user || (isAdmin && query.data === undefined && !query.isError)) {
    return shell(
      <Card>
        <CardContent className="flex min-h-48 items-center justify-center">
          <Loader2 aria-hidden className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>,
    );
  }

  if (!isAdmin) {
    return shell(
      <Card>
        <CardContent className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
          {t('settingsDesk.marketing.adminsOnly')}
        </CardContent>
      </Card>,
    );
  }

  if (query.data === undefined) {
    return shell(
      <Card>
        <CardContent className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
          <p className="text-sm font-semibold">{t('settingsDesk.marketing.loadFailedTitle')}</p>
          <p className="text-sm text-muted-foreground">{t('settingsDesk.marketing.loadFailedBody')}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className={TAP}
          >
            {query.isFetching && <Loader2 aria-hidden className="size-4 animate-spin" />}
            {t('settingsDesk.marketing.retry')}
          </Button>
        </CardContent>
      </Card>,
    );
  }

  // Keyed on the saved version: a save (or another admin's change picked
  // up by a refetch) restarts the draft from the server's copy.
  return <MarketingEditor key={query.data.updatedAt ?? 'new'} settings={query.data} header={header} />;
}

function MarketingEditor({ settings, header }: { settings: MarketingSettings; header: ReactNode }) {
  const { t, lang } = useT();
  const save = useSaveMarketingSettings();
  const [draft, setDraft] = useState<MarketingIntegrations>(settings.integrations);
  const [consentRequired, setConsentRequired] = useState(settings.consentRequired);
  const consentId = useId();

  const errors = Object.fromEntries(
    MARKETING_PROVIDER_KEYS.map((provider) => [provider, fieldError(provider, draft[provider])]),
  ) as Record<MarketingProvider, FieldError>;
  const valid = MARKETING_PROVIDER_KEYS.every((provider) => errors[provider] === null);
  const hasEdits =
    consentRequired !== settings.consentRequired ||
    MARKETING_PROVIDER_KEYS.some(
      (provider) =>
        draft[provider].enabled !== settings.integrations[provider].enabled ||
        normalizeTagId(provider, draft[provider].id) !== settings.integrations[provider].id,
    );

  const update = (provider: MarketingProvider, patch: Partial<{ id: string; enabled: boolean }>) =>
    setDraft((current) => ({ ...current, [provider]: { ...current[provider], ...patch } }));

  const onSave = () => {
    if (!valid || !hasEdits || save.isPending) return;
    const integrations = Object.fromEntries(
      MARKETING_PROVIDER_KEYS.map((provider) => [
        provider,
        { id: normalizeTagId(provider, draft[provider].id), enabled: draft[provider].enabled },
      ]),
    ) as MarketingIntegrations;
    save.mutate({ integrations, consentRequired });
  };

  return (
    <div className="@container/main flex w-full flex-1 flex-col gap-4 p-4 lg:p-6">
      {header}

      <div
        className={cn(
          'grid grid-cols-1 items-start gap-4 @5xl/main:grid-cols-2 @5xl/main:gap-6',
          // Keep a focused field clear of the sticky save bar.
          (hasEdits || !valid) && '[&>:not(:last-child)_:is(button,input)]:scroll-mb-32',
        )}
      >
        <Card className="@5xl/main:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-semibold">{t('settingsDesk.marketing.consentTitle')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 [&>:first-child]:border-t-0 [&>:first-child]:pt-0">
            <SettingsSwitchRow
              id={consentId}
              label={t('settingsDesk.marketing.consentLabel')}
              help={t('settingsDesk.marketing.consentHelp')}
              helpId={`${consentId}-help`}
              checked={consentRequired}
              onCheckedChange={setConsentRequired}
            />
            {!consentRequired && (
              <p
                role="status"
                className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                {t('settingsDesk.marketing.consentOffWarning')}
              </p>
            )}
            <p className="text-sm text-muted-foreground">{t('settingsDesk.marketing.privacyReminder')}</p>
          </CardContent>
        </Card>

        {MARKETING_GROUPS.map((group) => {
          const active = group.providers.filter((provider) => draft[provider].enabled).length;
          return (
            <Card key={group.key}>
              <CardHeader className="flex flex-row items-center justify-between gap-3">
                <CardTitle className="text-base font-semibold">
                  {t(`settingsDesk.marketing.groups.${group.key}`)}
                </CardTitle>
                {active > 0 && (
                  <Badge variant="outline" className={RULE_ON}>
                    {t('settingsDesk.marketing.activeCount', { count: String(active) })}
                  </Badge>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {group.providers.map((provider) => (
                  <ProviderRow
                    key={provider}
                    provider={provider}
                    value={draft[provider]}
                    error={errors[provider]}
                    onChange={(patch) => update(provider, patch)}
                  />
                ))}
              </CardContent>
            </Card>
          );
        })}

        {/* ─── Save ─────────────────────────────────────────────────────── */}
        <div
          className={cn(
            'col-span-full flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end',
            (hasEdits || !valid) &&
              'sticky bottom-0 z-10 -mx-4 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:-mx-6 lg:px-6',
          )}
        >
          <p className="text-sm text-muted-foreground sm:me-auto" aria-live="polite">
            {!valid
              ? t('settingsDesk.marketing.fixErrors')
              : hasEdits
                ? t('settingsDesk.marketing.unsavedChanges')
                : settings.updatedAt
                  ? t('settingsDesk.marketing.lastSaved', {
                      date: `${formatBusinessDay(settings.updatedAt, lang)} ${formatBusinessTime(settings.updatedAt, lang)}`,
                    })
                  : null}
          </p>
          <Button
            type="button"
            onClick={onSave}
            disabled={!valid || !hasEdits || save.isPending}
            className={cn(TAP, 'w-full sm:w-auto')}
          >
            {save.isPending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
            {t('settingsDesk.marketing.save')}
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * One tag: its name and switch on the first line, the ID field under it
 * (full width on a phone), then where to find the ID, or what is wrong.
 */
function ProviderRow({
  provider,
  value,
  error,
  onChange,
}: {
  provider: MarketingProvider;
  value: { id: string; enabled: boolean };
  error: FieldError;
  onChange: (patch: Partial<{ id: string; enabled: boolean }>) => void;
}) {
  const { t } = useT();
  const id = useId();
  const switchId = `${id}-switch`;
  const inputId = `${id}-input`;
  const messageId = `${id}-message`;
  const name = t(`settingsDesk.marketing.providers.${provider}.name`);
  const message =
    error === 'invalid'
      ? t('settingsDesk.marketing.invalidId', { example: MARKETING_PROVIDERS[provider].example })
      : error === 'missing'
        ? t('settingsDesk.marketing.missingId')
        : t(`settingsDesk.marketing.providers.${provider}.help`);

  return (
    <div className="space-y-2 border-t pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-4">
        <Label
          htmlFor={switchId}
          className="flex min-h-11 flex-1 cursor-pointer items-center gap-2 text-sm font-semibold pointer-coarse:min-h-12 pointer-fine:min-h-0"
        >
          {name}
          {value.enabled && !error ? (
            <Badge variant="outline" className={cn(RULE_ON, 'font-semibold')}>
              {t('settingsDesk.marketing.on')}
            </Badge>
          ) : null}
        </Label>
        <Switch
          id={switchId}
          checked={value.enabled}
          onCheckedChange={(enabled) => onChange({ enabled })}
          aria-describedby={messageId}
          className="data-unchecked:border-muted-foreground/50"
        />
      </div>
      <Label htmlFor={inputId} className="sr-only">
        {t('settingsDesk.marketing.idLabel', { name })}
      </Label>
      <Input
        id={inputId}
        value={value.id}
        onChange={(event) => onChange({ id: event.target.value })}
        onBlur={() => {
          const normalized = normalizeTagId(provider, value.id);
          if (normalized !== value.id) onChange({ id: normalized });
        }}
        placeholder={MARKETING_PROVIDERS[provider].example}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={80}
        aria-invalid={error ? true : undefined}
        aria-describedby={messageId}
        className={cn(TAP, 'font-mono text-sm')}
      />
      <p id={messageId} className={cn('text-sm', error ? 'text-destructive' : 'text-muted-foreground')}>
        {message}
      </p>
    </div>
  );
}
