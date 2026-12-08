'use client';

import { useCallback } from 'react';
import { formatPercent } from '@/lib/billing/format-rate';
import {
  billingRuleKind,
  isBillingRuleField,
  readRuleValue,
  type BillingRuleField,
} from '@/lib/billing/billing-settings-rules';
import { useT } from '@/lib/i18n/lang-context';
import { formatPrice } from '@/lib/utils/currency';

/**
 * How a fiscal / rollout setting reads, in the history and in the save
 * confirmation: "Activée", "1 %", "1 000,000 TND", "6 mois". One place, so
 * the two lists never word a value differently.
 */
export function useBillingRuleFormat(currency: string) {
  const { t, lang } = useT();

  const fieldLabel = useCallback(
    (field: string): string =>
      isBillingRuleField(field) || field === 'priceBasis'
        ? t(`withholdingRules.history.fields.${field}`)
        : field,
    [t],
  );

  const valueLabel = useCallback(
    (field: BillingRuleField | string, raw: unknown): string => {
      // The switch-day row (prices became HT): "ttc" → "ht".
      if (field === 'priceBasis' && (raw === 'ttc' || raw === 'ht')) {
        return t(`withholdingRules.history.priceBasis.${raw}`);
      }
      const value = readRuleValue(raw);
      if (value === null) return '—';
      if (!isBillingRuleField(field)) return String(value);
      switch (billingRuleKind(field)) {
        case 'switch':
          // « Rappels de brouillons : Activés », not « Activée ».
          if (field === 'draftReminderEnabled') {
            return t(
              value === true
                ? 'withholdingRules.history.onPlural'
                : 'withholdingRules.history.offPlural',
            );
          }
          return t(value === true ? 'withholdingRules.history.on' : 'withholdingRules.history.off');
        case 'percent':
          // Shown outside t(): the no-break space is ours to put (D17).
          return formatPercent(Number(value), lang);
        case 'amount':
          return formatPrice(Number(value), currency);
        case 'months':
          return Number(value) === 1
            ? t('withholdingRules.history.oneMonth')
            : t('withholdingRules.history.months', { count: Number(value) });
      }
    },
    [currency, lang, t],
  );

  return { fieldLabel, valueLabel };
}
