import type { Lang } from '@/lib/i18n/dict';

/**
 * "19", "7,5", "12,555" (fr) / "12.555" (en): a rate as a person writes
 * it, with up to 3 decimals like the stored TVA rate (a TVA of 12,555 %
 * never prints « 12,56 »). The dictionary strings carry the "%" sign
 * ("TVA ({rate} %)").
 *
 * Plain TS without JSX, so node --test loads it (format-rate.test.mjs);
 * components/payments/withholding.tsx re-exports it for its callers.
 */
export function formatRate(rate: number | string | null | undefined, lang: Lang): string {
  const parsed = Number(rate ?? 0);
  return (Number.isFinite(parsed) ? parsed : 0).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', {
    maximumFractionDigits: 3,
  });
}

// String.fromCharCode, not a typed escape (memory: oralign-frontend-preview).
const NBSP = String.fromCharCode(0xa0);

/**
 * "19 %" with a no-break space, for a rate shown OUTSIDE t() (the rules
 * history, the save confirmation), which keepPercentWithNumber never sees:
 * « 19 » never ends a line with « % » starting the next (D17).
 */
export function formatPercent(rate: number | string | null | undefined, lang: Lang): string {
  return `${formatRate(rate, lang)}${NBSP}%`;
}
