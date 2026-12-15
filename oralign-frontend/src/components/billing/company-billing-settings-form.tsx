'use client';

import { useCallback, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image as ImageIcon, Loader2, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CountryCityPicker, DEFAULT_COUNTRY } from '@/components/ui/country-city-picker';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { BillingRulesConfirmDialog } from '@/components/billing/billing-rules-confirm-dialog';
import {
  BILLING_HISTORY_PAGE_SIZE,
  BillingSettingsHistory,
} from '@/components/billing/billing-settings-history';
import { CompanyBillingSettingsSkeleton } from '@/components/billing/company-billing-settings-skeleton';
import { DraftReminderCard } from '@/components/billing/draft-reminder-card';
import { InactivityRuleCard } from '@/components/billing/inactivity-rule-card';
import { SettingsField as Field } from '@/components/billing/settings-field';
import { SettingsSwitchRow } from '@/components/billing/settings-switch-row';
import { WelcomeGiftSettingsCard } from '@/components/billing/welcome-gift-settings-card';
import { WithholdingSettingsCard } from '@/components/billing/withholding-settings-card';
import { companyBillingService } from '@/lib/api/company-billing.service';
import {
  billingRuleChanges,
  MAX_PRICE_HT,
  parseInactivityMonths,
  parseNextNumber,
  parseRate,
  parseSettingsAmounts,
  parseWithholdingRate,
  type BillingRuleChange,
  type BillingRuleValues,
} from '@/lib/billing/billing-settings-rules';
import {
  useBillingSettingsHistory,
  useCompanyBilling,
  useDeleteCompanyLogo,
  useUploadCompanyLogo,
  useUpsertCompanyBilling,
} from '@/lib/hooks/use-company-billing';
import { useAuth } from '@/lib/providers/auth-provider';
import {
  DevisLanguage,
  type BankDetails,
  type CompanyBillingSettings,
  type TranslatedTexts,
  type UpsertCompanyBillingSettingsDto,
} from '@/lib/types';
import { useT } from '@/lib/i18n/lang-context';
import { formatRate } from '@/lib/billing/format-rate';
import { previewExclusiveSplit } from '@/lib/billing/tax-split';
import { cn } from '@/lib/utils';
import { formatBusinessDay, formatBusinessTime } from '@/lib/utils/business-day';
import { formatAmount, formatPrice } from '@/lib/utils/currency';

// 44 px narrow, 36 px desktop, 48 px touch.
const TAP = 'h-11 sm:h-9 pointer-coarse:h-12';
// TabsList sets group-data-horizontal/tabs:h-8 (same prefix to override it)
// and pads 3 px: the list grows with its triggers, and the triggers carry
// the target size (44 px narrow, 48 px touch, 30 + 6 = 36 px on desktop).
const TABS_TAP = 'group-data-horizontal/tabs:h-auto';
const TAB_TRIGGER_TAP = 'min-h-11 px-3 sm:min-h-[30px] pointer-coarse:min-h-12';

// ─── Draft model ─────────────────────────────────────────────────────────

/** Free-text inputs. Saved trimmed; '' clears the stored value. */
type TextKey =
  | 'companyName'
  | 'companyAddress'
  | 'companyCity'
  | 'companyCountry'
  | 'companyPhone'
  | 'companyEmail'
  | 'taxRegistrationNumber'
  | 'tradeName'
  | 'legalForm'
  | 'registreDeCommerce'
  | 'hostingProvider'
  | 'hostingProviderUrl'
  | 'websiteDomain'
  | 'defaultCurrency'
  | 'devisPrefix';

/** Non-negative amounts (3 decimals: TND millimes). */
type AmountKey =
  | 'defaultTreatmentFee'
  | 'stampDuty'
  | 'withholdingThreshold'
  | 'cbctSupplementFee'
  | 'refinementTwoArchesFee'
  | 'refinementSingleArchFee'
  | 'replacementAlignerFee'
  | 'transferTemplateFee'
  | 'retainersFee';

/**
 * Number inputs keep the string being typed — emptying one no longer
 * snaps it back to "0" / "1" — and are parsed and validated on save.
 */
type NumberKey =
  | AmountKey
  | 'defaultTvaRate'
  | 'withholdingRate'
  | 'inactivityMonths'
  | 'devisNextNumber';

type ToggleKey =
  | 'cbctSupplementEnabled'
  | 'loyaltyEnabled'
  | 'withholdingEnabled'
  | 'inactivityRuleEnabled'
  | 'draftReminderEnabled';

type FormFields = Record<TextKey | NumberKey, string> & Record<ToggleKey, boolean>;

interface Draft {
  fields: FormFields;
  legal: Required<TranslatedTexts>;
  footer: Required<TranslatedTexts>;
  bank: Required<BankDetails>;
}

/**
 * What the admin changed, laid over the saved row. Never "seeded": data
 * arriving or changing (refetch, logo upload, the gift switch) updates the
 * untouched fields and leaves the typed ones alone.
 */
interface Edits {
  fields: Partial<FormFields>;
  legal: Partial<TranslatedTexts>;
  footer: Partial<TranslatedTexts>;
  bank: Partial<BankDetails>;
}

const NO_EDITS: Edits = { fields: {}, legal: {}, footer: {}, bank: {} };

const toTexts = (texts?: TranslatedTexts | null): Required<TranslatedTexts> => ({
  fr: texts?.fr ?? '',
  en: texts?.en ?? '',
  ar: texts?.ar ?? '',
});

function draftFromSettings(settings: CompanyBillingSettings | null): Draft {
  const s = settings;
  return {
    fields: {
      companyName: s?.companyName ?? '',
      companyAddress: s?.companyAddress ?? '',
      companyCity: s?.companyCity ?? '',
      // Preselected Tunisia is part of the draft, so what the picker shows
      // is exactly what Save stores (it used to show Tunisia and send '').
      // The country is mandatory (the picker has no clear button): a Save
      // can never store null that this default would then hide.
      companyCountry: s?.companyCountry || DEFAULT_COUNTRY.name,
      companyPhone: s?.companyPhone ?? '',
      companyEmail: s?.companyEmail ?? '',
      taxRegistrationNumber: s?.taxRegistrationNumber ?? '',
      tradeName: s?.tradeName ?? '',
      legalForm: s?.legalForm ?? '',
      registreDeCommerce: s?.registreDeCommerce ?? '',
      hostingProvider: s?.hostingProvider ?? '',
      hostingProviderUrl: s?.hostingProviderUrl ?? '',
      websiteDomain: s?.websiteDomain ?? '',
      defaultTvaRate: String(s?.defaultTvaRate ?? 19),
      defaultTreatmentFee: String(s?.defaultTreatmentFee ?? 0),
      // "Droit de timbre" — Tunisian fiscal stamp, ADDED to every payment
      // (each payment has its own facture). Backend column defaults to 1.000 TND.
      stampDuty: String(s?.stampDuty ?? 1),
      // Retenue à la source (spec §4): the master switch (off until the
      // accountant validates; an older API without it reads as off), the
      // rate and the threshold. Defaults = the backend's (1 %, 1 000).
      withholdingEnabled: s?.withholdingEnabled ?? false,
      withholdingRate: String(s?.withholdingRate ?? 1),
      withholdingThreshold: String(s?.withholdingThreshold ?? 1000),
      // Doctor inactivity rule (spec §5): rollout switch, period in months.
      inactivityRuleEnabled: s?.inactivityRuleEnabled ?? false,
      inactivityMonths: String(s?.inactivityMonths ?? 6),
      // Draft reminders to practitioners: on by default (backend default).
      draftReminderEnabled: s?.draftReminderEnabled ?? true,
      // CBCT paid supplement — off by default; enabling it prices CBCT
      // requests on NEW orders only (existing orders keep their snapshot).
      cbctSupplementEnabled: s?.cbctSupplementEnabled ?? false,
      cbctSupplementFee: String(s?.cbctSupplementFee ?? 0),
      refinementTwoArchesFee: String(s?.refinementTwoArchesFee ?? 0),
      refinementSingleArchFee: String(s?.refinementSingleArchFee ?? 0),
      replacementAlignerFee: String(s?.replacementAlignerFee ?? 0),
      // Transfer template (gouttière de transfert), per tray, HT: an older
      // API without the column reads as 0 (not configured).
      transferTemplateFee: String(s?.transferTemplateFee ?? 0),
      retainersFee: String(s?.retainersFee ?? 0),
      loyaltyEnabled: s?.loyaltyEnabled ?? true,
      defaultCurrency: s?.defaultCurrency ?? 'TND',
      devisPrefix: s?.devisPrefix ?? 'DEV',
      devisNextNumber: String(s?.devisNextNumber ?? 1),
    },
    legal: toTexts(s?.legalTextTranslations),
    footer: toTexts(s?.footerTextTranslations),
    bank: {
      bankName: s?.bankDetails?.bankName ?? '',
      accountName: s?.bankDetails?.accountName ?? '',
      rib: s?.bankDetails?.rib ?? '',
      iban: s?.bankDetails?.iban ?? '',
      swift: s?.bankDetails?.swift ?? '',
    },
  };
}

// ─── Number parsing (lib/billing/billing-settings-rules: the DTO limits) ──

type NumberError =
  | 'amount'
  | 'price'
  | 'rate'
  | 'percent'
  | 'rateRequired'
  | 'months'
  | 'nextNumber';

const NUMBER_ERROR_KEYS: Record<NumberError, string> = {
  amount: 'settingsDesk.billing.invalidAmount',
  // Names the ceiling ({max}): the server refuses a price above it (400).
  price: 'settingsDesk.billing.invalidPrice',
  rate: 'settingsDesk.billing.invalidRate',
  percent: 'settingsDesk.billing.invalidWithholdingRate',
  // The server refuses to switch the retenue on at 0 % (400).
  rateRequired: 'withholdingRules.settings.rateRequired',
  months: 'settingsDesk.billing.invalidMonths',
  nextNumber: 'settingsDesk.billing.invalidNextNumber',
};

function parseNumbers(fields: FormFields) {
  // The 8 prices up to MAX_PRICE_HT, the retenue threshold up to the
  // Decimal(12,3) bound. A disabled CBCT fee is not saved when invalid
  // (see handleSave), so it never blocks the save either.
  const amounts = parseSettingsAmounts(fields, fields.cbctSupplementEnabled);
  const values: Partial<Record<NumberKey, number>> = { ...amounts.values };
  const errors: Partial<Record<NumberKey, NumberError>> = { ...amounts.errors };
  const rate = parseRate(fields.defaultTvaRate);
  if (rate !== null) values.defaultTvaRate = rate;
  else errors.defaultTvaRate = 'rate';
  const withholding = parseWithholdingRate(fields.withholdingRate);
  if (withholding === null) errors.withholdingRate = 'percent';
  else if (fields.withholdingEnabled && withholding === 0) errors.withholdingRate = 'rateRequired';
  else values.withholdingRate = withholding;
  const months = parseInactivityMonths(fields.inactivityMonths);
  if (months !== null) values.inactivityMonths = months;
  else errors.inactivityMonths = 'months';
  const next = parseNextNumber(fields.devisNextNumber);
  if (next !== null) values.devisNextNumber = next;
  else errors.devisNextNumber = 'nextNumber';
  return { values, errors, valid: Object.keys(errors).length === 0 };
}

/**
 * The journaled fiscal / rollout values of the saved row (null before the
 * first save: nothing to confirm then). A field an older API omits reads
 * as null, so the confirmation lists it as set.
 */
function savedRuleValues(
  settings: CompanyBillingSettings | null,
): Partial<Record<keyof BillingRuleValues, number | boolean | null>> | null {
  if (!settings) return null;
  return {
    withholdingEnabled: settings.withholdingEnabled ?? null,
    withholdingRate: settings.withholdingRate,
    withholdingThreshold: settings.withholdingThreshold ?? null,
    stampDuty: settings.stampDuty,
    defaultTvaRate: settings.defaultTvaRate,
    inactivityRuleEnabled: settings.inactivityRuleEnabled ?? null,
    inactivityMonths: settings.inactivityMonths ?? null,
    draftReminderEnabled: settings.draftReminderEnabled ?? null,
  };
}

/** A save waiting on the rules confirmation. */
interface PendingSave {
  changes: BillingRuleChange[];
  dto: UpsertCompanyBillingSettingsDto;
  /** The edits the dto was built from (dropped once saved, unless retyped). */
  submitted: Edits;
}

// ─── Page ────────────────────────────────────────────────────────────────

/**
 * Admin page for the company-billing-settings singleton.
 *
 * Sections:
 *   • Oralign gift (its own instant switch — WelcomeGiftSettingsCard)
 *   • TVA et tarifs: the TVA rate, the stamp and every tariff, all HT
 *     (owner decision 2026-12-03: the TVA is added at payment)
 *   • Company info (name + address + contact + tax id + logo)
 *   • Legal identity, quote numbering, the rules (retenue à la source,
 *     practitioner inactivity, draft reminders), translations, bank details — saved
 *     together by the Save bar; a save that moves a fiscal or rollout
 *     setting is confirmed first, change by change
 *   • The journal of those rules (read only)
 *
 * When no settings row exists yet the admin fills in companyName and saves
 * to create it.
 */
export function CompanyBillingSettingsForm() {
  const { t } = useT();
  const { user, isAdmin } = useAuth();
  const settingsQuery = useCompanyBilling(isAdmin);

  const header = (
    <header>
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('settingsDesk.configuration.title')}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t('accountBillingSettings.subtitle')}</p>
    </header>
  );

  // The session is read after the first client render (AuthProvider), so an
  // admin briefly has no user: wait for it instead of flashing "admins only".
  if (!user) return <CompanyBillingSettingsSkeleton header={header} />;

  if (!isAdmin) {
    return (
      <div className="@container/main flex flex-1 flex-col gap-4 p-4 lg:p-6">
        <Card>
          <CardContent className="flex min-h-48 items-center justify-center text-sm text-muted-foreground">
            {t('accountBillingSettings.adminsOnly')}
          </CardContent>
        </Card>
      </div>
    );
  }

  if (settingsQuery.data === undefined) {
    if (!settingsQuery.isError) return <CompanyBillingSettingsSkeleton header={header} />;
    return (
      <div className="@container/main flex flex-1 flex-col gap-4 p-4 lg:p-6">
        {header}
        <Card>
          <CardContent className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
            <p className="text-sm font-medium">{t('settingsDesk.billing.loadFailedTitle')}</p>
            <p className="text-sm text-muted-foreground">{t('settingsDesk.billing.loadFailedBody')}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => void settingsQuery.refetch()}
              disabled={settingsQuery.isFetching}
              className={TAP}
            >
              {settingsQuery.isFetching && <Loader2 aria-hidden className="size-4 animate-spin" />}
              {t('settingsDesk.billing.retry')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Mounted once the row (or "none yet") is known: the draft starts from
  // real data, never from defaults that would then be swapped out.
  return <BillingSettingsEditor settings={settingsQuery.data} header={header} />;
}

function BillingSettingsEditor({
  settings,
  header,
}: {
  settings: CompanyBillingSettings | null;
  header: ReactNode;
}) {
  const { t, lang } = useT();
  const upsert = useUpsertCompanyBilling();
  const upload = useUploadCompanyLogo();
  const removeLogo = useDeleteCompanyLogo();
  // Page 1 of the rules journal: the same query (and cache entry) as the
  // history card below, read here for the retenue's "last changed" line.
  const history = useBillingSettingsHistory(1, BILLING_HISTORY_PAGE_SIZE, settings !== null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const idPrefix = useId();
  const [pendingSave, setPendingSave] = useState<PendingSave | null>(null);

  const base = useMemo(() => draftFromSettings(settings), [settings]);
  const [edits, setEdits] = useState<Edits>(NO_EDITS);
  const form = useMemo<FormFields>(
    () => ({ ...base.fields, ...edits.fields }),
    [base.fields, edits.fields],
  );
  const legal = { ...base.legal, ...edits.legal };
  const footer = { ...base.footer, ...edits.footer };
  const bank = { ...base.bank, ...edits.bank };
  const numbers = useMemo(() => parseNumbers(form), [form]);

  // Stable setters: the memoised <Field>s re-render only when their own
  // value changes, not on every keystroke elsewhere in the form.
  const setText = useCallback((name: TextKey | NumberKey, value: string) => {
    setEdits((current) => ({ ...current, fields: { ...current.fields, [name]: value } }));
  }, []);
  const setToggle = useCallback((name: ToggleKey, value: boolean) => {
    setEdits((current) => ({ ...current, fields: { ...current.fields, [name]: value } }));
  }, []);
  const setBank = useCallback((name: keyof BankDetails, value: string) => {
    setEdits((current) => ({ ...current, bank: { ...current.bank, [name]: value } }));
  }, []);
  const setLegal = (code: keyof TranslatedTexts, value: string) =>
    setEdits((current) => ({ ...current, legal: { ...current.legal, [code]: value } }));
  const setFooter = (code: keyof TranslatedTexts, value: string) =>
    setEdits((current) => ({ ...current, footer: { ...current.footer, [code]: value } }));

  const logoUrl = useMemo(
    () => companyBillingService.resolveLogoUrl(settings?.companyLogoPath),
    [settings?.companyLogoPath],
  );

  const numberError = (key: NumberKey): string | undefined => {
    const error = numbers.errors[key];
    return error
      ? t(NUMBER_ERROR_KEYS[error], { max: formatAmount(MAX_PRICE_HT, { fractionDigits: 0 }) })
      : undefined;
  };

  const currency = form.defaultCurrency.trim() || 'TND';
  // Prices are HT: the TVA rate typed (null while invalid) and, under each
  // tariff, its TTC at that rate as the server adds it (per component,
  // half-up to the millime: lib/billing/tax-split).
  const tvaRate = numbers.values.defaultTvaRate ?? null;
  const ttcHint = (key: AmountKey, before?: string): string | undefined => {
    const amount = numbers.values[key];
    const ttc =
      tvaRate !== null && amount !== undefined && amount > 0
        ? t('taxBasis.settings.ttcHint', {
            ttc: formatPrice(previewExclusiveSplit(amount, tvaRate).ttc, currency),
          })
        : null;
    return [before, ttc].filter(Boolean).join(' · ') || undefined;
  };
  const hasEdits = edits !== NO_EDITS;
  const canSave = !upsert.isPending && form.companyName.trim() !== '' && numbers.valid;

  // "Dernière modification le … par …" under the retenue: its latest
  // journaled change (switch, rate or threshold), Tunis time.
  const lastWithholdingChange = useMemo(() => {
    const entry = history.data?.data.find((row) => row.field.startsWith('withholding'));
    if (!entry) return null;
    return {
      date: `${formatBusinessDay(entry.createdAt, lang)} ${formatBusinessTime(entry.createdAt, lang)}`,
      actor: entry.actorName ?? t('withholdingRules.history.system'),
    };
  }, [history.data, lang, t]);

  const submit = (dto: UpsertCompanyBillingSettingsDto, submitted: Edits) => {
    upsert.mutate(dto, {
      // The cache now holds the saved row: drop the overlay so the form
      // shows it — unless the admin kept typing while it was saving.
      onSuccess: () => setEdits((current) => (current === submitted ? NO_EDITS : current)),
      // Saved or refused (the toast says why), the confirmation is done.
      onSettled: () => setPendingSave(null),
    });
  };

  const handleSave = () => {
    if (!canSave) return;
    const n = numbers.values;
    // Every optional text goes out trimmed, '' included: the backend
    // stores '' as "cleared" (undefined would keep the old value).
    const text = (key: TextKey) => form[key].trim();
    const submitted = edits;
    const dto: UpsertCompanyBillingSettingsDto = {
      companyName: text('companyName'),
      companyAddress: text('companyAddress'),
      companyCity: text('companyCity'),
      companyCountry: text('companyCountry'),
      companyPhone: text('companyPhone'),
      companyEmail: text('companyEmail'),
      taxRegistrationNumber: text('taxRegistrationNumber'),
      tradeName: text('tradeName'),
      legalForm: text('legalForm'),
      registreDeCommerce: text('registreDeCommerce'),
      hostingProvider: text('hostingProvider'),
      hostingProviderUrl: text('hostingProviderUrl'),
      websiteDomain: text('websiteDomain'),
      defaultTvaRate: n.defaultTvaRate,
      defaultTreatmentFee: n.defaultTreatmentFee,
      stampDuty: n.stampDuty,
      withholdingRate: n.withholdingRate,
      withholdingEnabled: form.withholdingEnabled,
      withholdingThreshold: n.withholdingThreshold,
      inactivityRuleEnabled: form.inactivityRuleEnabled,
      inactivityMonths: n.inactivityMonths,
      draftReminderEnabled: form.draftReminderEnabled,
      cbctSupplementEnabled: form.cbctSupplementEnabled,
      // Undefined (= unchanged) only when the supplement is off and its
      // draft is not a number.
      cbctSupplementFee: n.cbctSupplementFee,
      refinementTwoArchesFee: n.refinementTwoArchesFee,
      refinementSingleArchFee: n.refinementSingleArchFee,
      replacementAlignerFee: n.replacementAlignerFee,
      transferTemplateFee: n.transferTemplateFee,
      retainersFee: n.retainersFee,
      loyaltyEnabled: form.loyaltyEnabled,
      // welcomeGiftEnabled is NOT sent: the gift card saves it on its own,
      // and a stale draft value must never overwrite that switch.
      defaultCurrency: currency,
      devisPrefix: text('devisPrefix') || 'DEV',
      devisNextNumber: n.devisNextNumber,
      legalTextTranslations: legal,
      footerTextTranslations: footer,
      bankDetails: bank,
    };
    // A save that moves a fiscal or rollout setting (journaled by the
    // server) is confirmed first, change by change; any other goes at once.
    // numbers.valid guarantees every rules value below is parsed.
    const next: BillingRuleValues = {
      withholdingEnabled: form.withholdingEnabled,
      withholdingRate: n.withholdingRate ?? 0,
      withholdingThreshold: n.withholdingThreshold ?? 0,
      stampDuty: n.stampDuty ?? 0,
      defaultTvaRate: n.defaultTvaRate ?? 0,
      inactivityRuleEnabled: form.inactivityRuleEnabled,
      inactivityMonths: n.inactivityMonths ?? 0,
      draftReminderEnabled: form.draftReminderEnabled,
    };
    const changes = billingRuleChanges(savedRuleValues(settings), next);
    if (changes.length > 0) setPendingSave({ changes, dto, submitted });
    else submit(dto, submitted);
  };

  return (
    <div className="@container/main flex w-full flex-1 flex-col gap-4 p-4 lg:p-6">
      {header}

      {/* Full width. One column on a phone in the DOM order (gift, TVA et
          tarifs, Société, Légales, Devis, Retenue, Inactivité, Rappels,
          Mentions, Banque); from 64 rem of main width the same order is
          split into two contiguous stacks, so reading and focus order never
          differ from what is seen (no display: contents, no order-*). The
          save bar stays the wrapper's last child. */}
      <div
        className={cn(
          'grid grid-cols-1 items-start gap-4 @5xl/main:grid-cols-2 @5xl/main:gap-6',
          // The sticky save bar (last child) covers the bottom of the
          // viewport: reserve its height (up to ~123 px on a phone with a
          // safe area) when Tab scrolls a control into view ([tabindex]: the
          // focusable FR/EN/AR tab panels). The bar itself is excluded, or
          // focusing Save would make the page jump.
          (hasEdits || !numbers.valid) &&
            '[&>:not(:last-child)_:is(a,button,input,summary,textarea,[tabindex])]:scroll-mb-32',
        )}
      >
        {/* ─── Left: gift, TVA et tarifs, company, legal ──────────────────── */}
        <div className="flex min-w-0 flex-col gap-4 @5xl/main:gap-6">
          <WelcomeGiftSettingsCard settings={settings} />

          {/* ─── TVA et tarifs ──────────────────────────────────────────────── */}
          {/* Prices are HT (owner decision 2026-12-03): the TVA rate is added
              to every price at payment, per component, then the stamp. Second
              on a phone, right under the gift. */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">{t('taxBasis.settings.cardTitle')}</CardTitle>
              <p className="text-sm text-muted-foreground">{t('taxBasis.settings.cardBody')}</p>
            </CardHeader>
            <CardContent className="@container space-y-5">
              <div className="grid gap-4 @md:grid-cols-2">
                <Field
                  name="defaultTvaRate"
                  label={t('taxBasis.settings.tvaRateLabel')}
                  value={form.defaultTvaRate}
                  inputMode="decimal"
                  onValueChange={setText}
                  placeholder="19"
                  numeric
                  helper={t('taxBasis.settings.tvaRateHelp', {
                    ht: formatAmount(1000),
                    ttc: formatAmount(previewExclusiveSplit(1000, tvaRate ?? 0).ttc),
                    rate: formatRate(tvaRate ?? 0, lang),
                  })}
                  error={numberError('defaultTvaRate')}
                />
                {/* "Droit de timbre" — Tunisian fiscal stamp (typically 1.000
                    TND), ADDED to every payment after the TVA. Decimal(12,3)
                    on the backend, so up to 3 decimals. 0 leaves it off. */}
                <Field
                  name="stampDuty"
                  label={t('accountBillingSettings.stampDutyLabel', { currency })}
                  value={form.stampDuty}
                  inputMode="decimal"
                  onValueChange={setText}
                  placeholder={t('accountBillingSettings.stampDutyPlaceholder')}
                  numeric
                  helper={t('taxBasis.settings.stampDutyHelp')}
                  error={numberError('stampDuty')}
                />
              </div>

              {/* ── Tariffs, all HT, each with its TTC at the rate above ──── */}
              <div className="space-y-4 border-t pt-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold">{t('taxBasis.settings.tariffsTitle')}</p>
                  <p className="text-sm text-muted-foreground">{t('taxBasis.settings.tariffsBody')}</p>
                </div>
                {/* CBCT paid supplement: enabled with a fee > 0, requesting
                    CBCT on a NEW order adds it to the professional fee (the
                    price is snapshotted onto the order server-side, so
                    changing it here never touches existing orders). */}
                <SettingsSwitchRow
                  id={`${idPrefix}-cbct`}
                  label={t('accountBillingSettings.cbctEnabledLabel')}
                  help={t('accountBillingSettings.cbctEnabledHelp')}
                  helpId={`${idPrefix}-cbct-help`}
                  nameIsLabel
                  checked={form.cbctSupplementEnabled}
                  onCheckedChange={(checked) => setToggle('cbctSupplementEnabled', checked)}
                />
                {/* Container grid, never a viewport breakpoint: two columns
                    from 28 rem of card width, in a full-width or half card. */}
                <div className="grid gap-4 @md:grid-cols-2">
                  {/* Professional / clinical fee: a policy default (the quote
                      itself stays editable for promotions). */}
                  <Field
                    name="defaultTreatmentFee"
                    label={t('taxBasis.settings.treatmentFeeLabel', { currency })}
                    value={form.defaultTreatmentFee}
                    inputMode="decimal"
                    onValueChange={setText}
                    placeholder="0"
                    numeric
                    helper={ttcHint('defaultTreatmentFee')}
                    error={numberError('defaultTreatmentFee')}
                  />
                  <Field
                    name="cbctSupplementFee"
                    label={t('taxBasis.settings.cbctFeeLabel', { currency })}
                    value={form.cbctSupplementFee}
                    inputMode="decimal"
                    disabled={!form.cbctSupplementEnabled}
                    onValueChange={setText}
                    placeholder="0"
                    numeric
                    helper={ttcHint('cbctSupplementFee', t('accountBillingSettings.cbctFeeHelp'))}
                    error={numberError('cbctSupplementFee')}
                  />
                  {/* Beyond-the-pack tariffs (grille 2026): shown on the packs
                      page and to practitioners; 0 = not configured, hidden. */}
                  <Field
                    name="refinementTwoArchesFee"
                    label={t('taxBasis.settings.refinementTwoLabel', { currency })}
                    value={form.refinementTwoArchesFee}
                    inputMode="decimal"
                    onValueChange={setText}
                    placeholder="0"
                    numeric
                    helper={ttcHint('refinementTwoArchesFee')}
                    error={numberError('refinementTwoArchesFee')}
                  />
                  <Field
                    name="refinementSingleArchFee"
                    label={t('taxBasis.settings.refinementOneLabel', { currency })}
                    value={form.refinementSingleArchFee}
                    inputMode="decimal"
                    onValueChange={setText}
                    placeholder="0"
                    numeric
                    helper={ttcHint('refinementSingleArchFee')}
                    error={numberError('refinementSingleArchFee')}
                  />
                  <Field
                    name="replacementAlignerFee"
                    label={t('taxBasis.settings.replacementLabel', { currency })}
                    value={form.replacementAlignerFee}
                    inputMode="decimal"
                    onValueChange={setText}
                    placeholder="0"
                    numeric
                    helper={ttcHint('replacementAlignerFee')}
                    error={numberError('replacementAlignerFee')}
                  />
                  <Field
                    name="transferTemplateFee"
                    label={t('taxBasis.settings.transferTemplateLabel', { currency })}
                    value={form.transferTemplateFee}
                    inputMode="decimal"
                    onValueChange={setText}
                    placeholder="0"
                    numeric
                    helper={ttcHint('transferTemplateFee')}
                    error={numberError('transferTemplateFee')}
                  />
                  <Field
                    name="retainersFee"
                    label={t('taxBasis.settings.retainersLabel', { currency })}
                    value={form.retainersFee}
                    inputMode="decimal"
                    onValueChange={setText}
                    placeholder="0"
                    numeric
                    helper={ttcHint('retainersFee')}
                    error={numberError('retainersFee')}
                  />
                </div>
              </div>

              {/* ── Loyalty program master switch ──────────────────────────
                  Off = attachPack never applies a loyalty discount; closed
                  quarters and issued quotes keep their snapshots. The row
                  draws its own divider (border-t pt-4): one hairline. */}
              <div>
                <SettingsSwitchRow
                  id={`${idPrefix}-loyalty`}
                  label={t('accountBillingSettings.loyaltyEnabledLabel')}
                  help={t('accountBillingSettings.loyaltyEnabledHelp')}
                  helpId={`${idPrefix}-loyalty-help`}
                  nameIsLabel
                  checked={form.loyaltyEnabled}
                  onCheckedChange={(checked) => setToggle('loyaltyEnabled', checked)}
                />
              </div>
            </CardContent>
          </Card>

          {/* ─── Logo + company info ────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                {t('accountBillingSettings.companyTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Logo */}
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <div className="grid h-20 w-32 place-items-center overflow-hidden rounded-md border bg-muted">
                  {logoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={logoUrl}
                      alt={t('accountBillingSettings.companyLogoAlt')}
                      width={128}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <ImageIcon aria-hidden className="size-6 text-muted-foreground/60" />
                  )}
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={upload.isPending}
                      className={TAP}
                    >
                      {upload.isPending ? (
                        <Loader2 aria-hidden className="size-4 animate-spin" />
                      ) : (
                        <Upload aria-hidden />
                      )}
                      {logoUrl
                        ? t('accountBillingSettings.replaceLogo')
                        : t('accountBillingSettings.uploadLogo')}
                    </Button>
                    {logoUrl && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeLogo.mutate()}
                        disabled={removeLogo.isPending}
                        className={cn(TAP, 'text-destructive hover:bg-destructive/10 hover:text-destructive')}
                      >
                        <Trash2 aria-hidden />
                        {t('accountBillingSettings.removeLogo')}
                      </Button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      tabIndex={-1}
                      aria-hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.currentTarget.value = '';
                        if (file) upload.mutate(file);
                      }}
                    />
                  </div>
                  <p className="max-w-md text-sm text-muted-foreground">
                    {t('accountBillingSettings.logoHint')}
                    {!logoUrl && <> {t('accountBillingSettings.logoDefaultHint')}</>}
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  name="companyName"
                  label={t('accountBillingSettings.companyName')}
                  required
                  value={form.companyName}
                  onValueChange={setText}
                  placeholder="Oralign SARL"
                  autoComplete="organization"
                />
                <Field
                  name="taxRegistrationNumber"
                  label={t('accountBillingSettings.taxRegistrationNumber')}
                  value={form.taxRegistrationNumber}
                  onValueChange={setText}
                  placeholder="MF 0000000A"
                />
                <Field
                  name="companyPhone"
                  label={t('accountBillingSettings.phone')}
                  type="tel"
                  value={form.companyPhone}
                  onValueChange={setText}
                  placeholder="+216 71 000 000"
                />
                <Field
                  name="companyEmail"
                  label={t('accountBillingSettings.email')}
                  type="email"
                  value={form.companyEmail}
                  onValueChange={setText}
                  placeholder="contact@oralign.com"
                />
                <Field
                  name="companyAddress"
                  label={t('accountBillingSettings.address')}
                  value={form.companyAddress}
                  onValueChange={setText}
                  placeholder={t('accountBillingSettings.addressPlaceholder')}
                  wide
                />
                {/* Country + City — searchable pickers over the world list. The
                    dataset (country-state-city, 8 MB of cities) loads only when
                    a list is opened; the stored names render without it.
                    Persisted as plain strings. */}
                <div className="sm:col-span-2">
                  <CountryCityPicker
                    value={{ country: form.companyCountry, city: form.companyCity }}
                    countryClearable={false}
                    onChange={(next) =>
                      setEdits((current) => ({
                        ...current,
                        fields: {
                          ...current.fields,
                          companyCountry: next.country,
                          companyCity: next.city,
                        },
                      }))
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* ─── Legal identity (mentions légales) ──────────────────────────── */}
          {/* These fields feed the public compliance pages (mentions légales,
              conditions de vente, …) that the payment provider requires. They
              are read via the public /company-billing-settings/legal-info
              endpoint, so keeping them here means nothing is hardcoded in the
              frontend — the admin controls the merchant's legal identity. */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                {t('accountBillingSettings.legalInfoTitle')}
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {t('accountBillingSettings.legalInfoBody')}
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field
                name="tradeName"
                label={t('accountBillingSettings.tradeName')}
                value={form.tradeName}
                onValueChange={setText}
                placeholder="Oralign"
              />
              <Field
                name="legalForm"
                label={t('accountBillingSettings.legalForm')}
                value={form.legalForm}
                onValueChange={setText}
                placeholder="SUARL / SARL / …"
              />
              <Field
                name="registreDeCommerce"
                label={t('accountBillingSettings.registreDeCommerce')}
                value={form.registreDeCommerce}
                onValueChange={setText}
                placeholder="B0000000000"
              />
              <Field
                name="websiteDomain"
                label={t('accountBillingSettings.websiteDomain')}
                value={form.websiteDomain}
                onValueChange={setText}
                placeholder="oralign.com.tn"
              />
              <Field
                name="hostingProvider"
                label={t('accountBillingSettings.hostingProvider')}
                value={form.hostingProvider}
                onValueChange={setText}
                placeholder="OVH, Vercel, …"
              />
              <Field
                name="hostingProviderUrl"
                label={t('accountBillingSettings.hostingProviderUrl')}
                type="url"
                value={form.hostingProviderUrl}
                onValueChange={setText}
                placeholder="https://www.ovh.com"
              />
            </CardContent>
          </Card>
        </div>

        {/* ─── Right: numbering, rules, translations, bank ──────────────────── */}
        <div className="flex min-w-0 flex-col gap-4 @5xl/main:gap-6">
          {/* ─── Quote numbering ───────────────────────────────────────────── */}
          {/* The TVA, the stamp and every tariff moved to « TVA et tarifs ».
              Its three short fields share one row once the card is wide
              (a half-width card at 1440 px): the two stacks then end
              level (REMAINDER-SPEC §F, ≤ 60 px apart). One column on a
              phone, two in a narrower card. */}
          <Card className="@container">
            <CardHeader>
              <CardTitle className="text-base font-semibold">{t('accountBillingSettings.quoteDefaultsTitle')}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {t('accountBillingSettings.quoteDefaultsBody')}
              </p>
            </CardHeader>
            <CardContent className="grid gap-4 @md:grid-cols-2 @xl:grid-cols-3">
              <Field
                name="devisPrefix"
                label={t('accountBillingSettings.devisPrefixLabel')}
                value={form.devisPrefix}
                onValueChange={setText}
                uppercase
                placeholder="DEV"
              />
              <Field
                name="devisNextNumber"
                label={t('accountBillingSettings.nextQuoteNumberLabel')}
                value={form.devisNextNumber}
                inputMode="numeric"
                onValueChange={setText}
                placeholder="1"
                numeric
                error={numberError('devisNextNumber')}
              />
              <Field
                name="defaultCurrency"
                label={t('accountBillingSettings.defaultCurrencyLabel')}
                value={form.defaultCurrency}
                onValueChange={setText}
                uppercase
                placeholder="TND"
              />
            </CardContent>
          </Card>

          {/* ─── Rules: retenue à la source (spec §4), inactivity (spec §5) ──── */}
          {/* Saved with the form; a change of any of them is confirmed first
              (BillingRulesConfirmDialog) and journaled by the server. */}
          <WithholdingSettingsCard
            savedEnabled={settings?.withholdingEnabled === true}
            enabled={form.withholdingEnabled}
            onEnabledChange={(checked) => setToggle('withholdingEnabled', checked)}
            rate={form.withholdingRate}
            threshold={form.withholdingThreshold}
            onValueChange={setText}
            rateError={numberError('withholdingRate')}
            thresholdError={numberError('withholdingThreshold')}
            parsedRate={numbers.values.withholdingRate ?? null}
            parsedThreshold={numbers.values.withholdingThreshold ?? null}
            stampDuty={numbers.values.stampDuty ?? null}
            currency={currency}
            lastChange={lastWithholdingChange}
          />

          <InactivityRuleCard
            savedEnabled={settings?.inactivityRuleEnabled === true}
            enabled={form.inactivityRuleEnabled}
            onEnabledChange={(checked) => setToggle('inactivityRuleEnabled', checked)}
            months={form.inactivityMonths}
            onMonthsChange={setText}
            monthsError={numberError('inactivityMonths')}
          />

          <DraftReminderCard
            savedEnabled={settings?.draftReminderEnabled !== false}
            enabled={form.draftReminderEnabled}
            onEnabledChange={(checked) => setToggle('draftReminderEnabled', checked)}
          />

          {/* ─── Translations ────────────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">{t('accountBillingSettings.translationsTitle')}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {t('accountBillingSettings.translationsBody')}
              </p>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue={DevisLanguage.FR}>
                <TabsList className={cn('w-full sm:w-fit', TABS_TAP)}>
                  <TabsTrigger value={DevisLanguage.FR} className={TAB_TRIGGER_TAP}>FR</TabsTrigger>
                  <TabsTrigger value={DevisLanguage.EN} className={TAB_TRIGGER_TAP}>EN</TabsTrigger>
                  <TabsTrigger value={DevisLanguage.AR} className={TAB_TRIGGER_TAP}>AR</TabsTrigger>
                </TabsList>

                {(
                  [
                    { code: 'fr' as const, labelKey: 'accountBillingSettings.languageFrench' },
                    { code: 'en' as const, labelKey: 'accountBillingSettings.languageEnglish' },
                    {
                      code: 'ar' as const,
                      labelKey: 'accountBillingSettings.languageArabic',
                      dir: 'rtl' as const,
                    },
                  ]
                ).map(({ code, labelKey, dir }) => {
                  const label = t(labelKey);
                  const legalPlaceholder = t(
                    code === 'fr'
                      ? 'accountBillingSettings.legalPlaceholderFr'
                      : code === 'en'
                        ? 'accountBillingSettings.legalPlaceholderEn'
                        : 'accountBillingSettings.legalPlaceholderAr',
                  );
                  const footerPlaceholder = t(
                    code === 'fr'
                      ? 'accountBillingSettings.footerPlaceholderFr'
                      : code === 'en'
                        ? 'accountBillingSettings.footerPlaceholderEn'
                        : 'accountBillingSettings.footerPlaceholderAr',
                  );
                  const legalId = `${idPrefix}-legal-${code}`;
                  const footerId = `${idPrefix}-footer-${code}`;
                  return (
                    <TabsContent key={code} value={code} className="space-y-3 pt-3">
                      <div className="grid gap-2">
                        <Label htmlFor={legalId}>{t('accountBillingSettings.legalText', { label })}</Label>
                        <Textarea
                          id={legalId}
                          rows={3}
                          dir={dir ?? 'ltr'}
                          value={legal[code]}
                          onChange={(e) => setLegal(code, e.target.value)}
                          placeholder={legalPlaceholder}
                          className="text-base md:text-sm"
                        />
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor={footerId}>{t('accountBillingSettings.footerText', { label })}</Label>
                        <Textarea
                          id={footerId}
                          rows={2}
                          dir={dir ?? 'ltr'}
                          value={footer[code]}
                          onChange={(e) => setFooter(code, e.target.value)}
                          placeholder={footerPlaceholder}
                          className="text-base md:text-sm"
                        />
                      </div>
                    </TabsContent>
                  );
                })}
              </Tabs>
            </CardContent>
          </Card>

          {/* ─── Bank details ────────────────────────────────────────────────── */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">
                {t('accountBillingSettings.bankDetailsTitle')}
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field
                name="bankName"
                label={t('accountBillingSettings.bankName')}
                value={bank.bankName}
                onValueChange={setBank}
                placeholder="BIAT"
              />
              <Field
                name="accountName"
                label={t('accountBillingSettings.accountName')}
                value={bank.accountName}
                onValueChange={setBank}
                placeholder="Oralign SARL"
              />
              <Field
                name="rib"
                label={t('accountBillingSettings.rib')}
                value={bank.rib}
                onValueChange={setBank}
                placeholder="123 4567890 1234567890"
              />
              <Field
                name="iban"
                label={t('accountBillingSettings.iban')}
                value={bank.iban}
                onValueChange={setBank}
                placeholder="TN59 0000 0000 0000 0000 0000"
              />
              <Field
                name="swift"
                label={t('accountBillingSettings.swift')}
                value={bank.swift}
                onValueChange={setBank}
                placeholder="BIATTNTT"
              />
            </CardContent>
          </Card>
        </div>

        {/* ─── Save ────────────────────────────────────────────────────────── */}
        <div
          className={cn(
            'col-span-full flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end',
            (hasEdits || !numbers.valid) &&
              'sticky bottom-0 z-10 -mx-4 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:-mx-6 lg:px-6',
          )}
        >
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {!numbers.valid
              ? t('settingsDesk.billing.fixErrors')
              : hasEdits
                ? t('settingsDesk.billing.unsavedChanges')
                : null}
          </p>
          <Button
            type="button"
            onClick={handleSave}
            disabled={!canSave}
            className={cn(TAP, 'w-full sm:w-auto')}
          >
            {upsert.isPending ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
            {t('accountBillingSettings.saveSettings')}
          </Button>
        </div>
      </div>

      {/* Read-only journal of the rules; nothing to show before the first save. */}
      {settings ? <BillingSettingsHistory currency={currency} /> : null}

      <BillingRulesConfirmDialog
        changes={pendingSave?.changes ?? []}
        currency={currency}
        pending={upsert.isPending}
        onConfirm={() => {
          if (pendingSave && !upsert.isPending) submit(pendingSave.dto, pendingSave.submitted);
        }}
        onCancel={() => setPendingSave(null)}
      />
    </div>
  );
}
