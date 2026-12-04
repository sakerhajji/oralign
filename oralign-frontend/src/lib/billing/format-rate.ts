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
