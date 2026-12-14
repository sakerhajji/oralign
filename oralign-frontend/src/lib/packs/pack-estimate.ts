/**
 * What the study of a case costs, on the practitioner's pack catalogue
 * (/dashboard/packs, study-overview-card), from the live settings.
 *
 * What the code charges:
 *   - the study (« Étude et plan de traitement 3D », the honoraires de
 *     traitement: CompanyBillingSettings.defaultTreatmentFee, HT) is paid
 *     on the order; the 3D plan cannot be prepared before it is paid
 *     (treatment-plan-gate.ts) unless the welcome gift waived it;
 *   - the CBCT supplement (cbctSupplementFee, HT) is added to that same
 *     charge when the practitioner attaches a CBCT to the order and the
 *     supplement is enabled (order-charge.ts);
 *   - the pack is then priced on the quote MINUS the study, CBCT included,
 *     even an offered one (owner decision 2026-12-14, backend
 *     study-deduction.rules.ts).
 * The droit de timbre is added to each payment and stays out of it.
 *
 * Pure: no React, no runtime import. The TVA maths come in as `split`
 * (lib/billing/tax-split `previewExclusiveSplit`), so `node --test` runs
 * it as it is:
 *   node --test src/lib/packs/pack-estimate.test.mjs
 */

/** One fee split HT / TVA / TTC; TVA and TTC are null without a rate. */
export interface EstimateLine {
  code: 'study' | 'cbct';
  ht: number;
  tva: number | null;
  ttc: number | null;
}

/** HT → TVA → TTC of one component (previewExclusiveSplit). */
export type SplitFn = (
  ht: number,
  ratePercent: number,
) => { ht: number; tva: number; ttc: number };

/** The case fees as the doctor-safe billing defaults carry them. */
export interface CaseFeeSettings {
  /** defaultTreatmentFee, HT. 0 or unreadable: no study fee. */
  defaultTreatmentFee?: number | string | null;
  /** The CBCT paid supplement: offered only when enabled and above 0. */
  cbctSupplementEnabled?: boolean | null;
  cbctSupplementFee?: number | string | null;
}

export interface CaseFeeLines {
  /** The study, null when no fee is configured. */
  study: EstimateLine | null;
  /** The CBCT supplement, null when it is off or not priced. */
  cbct: EstimateLine | null;
}

/** A money input as a positive amount on 3 decimals, or 0 (null, blank, negative, NaN). */
function positiveAmount(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const n = Number(value);
  // Same cleaning as tax-split: `× 1000` rounded as an exact integer.
  return Number.isFinite(n) && n > 0 ? Math.round(Number((n * 1000).toPrecision(15))) / 1000 : 0;
}

/** A usable TVA rate (0..100), or null when none is known. */
function usableRate(rate: number | string | null | undefined): number | null {
  if (rate === null || rate === undefined || rate === '') return null;
  const n = Number(rate);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

function lineOf(
  code: EstimateLine['code'],
  ht: number,
  rate: number | null,
  split: SplitFn,
): EstimateLine {
  if (rate === null) return { code, ht, tva: null, ttc: null };
  const taxed = split(ht, rate);
  return { code, ht: taxed.ht, tva: taxed.tva, ttc: taxed.ttc };
}

/** The study and the CBCT supplement of one case, each taxed on its own. */
export function caseFeeLines(
  settings: CaseFeeSettings | null | undefined,
  tvaRate: number | string | null | undefined,
  split: SplitFn,
): CaseFeeLines {
  const rate = usableRate(tvaRate);
  const studyHt = positiveAmount(settings?.defaultTreatmentFee);
  const cbctHt =
    settings?.cbctSupplementEnabled === true ? positiveAmount(settings.cbctSupplementFee) : 0;
  return {
    study: studyHt > 0 ? lineOf('study', studyHt, rate, split) : null,
    cbct: cbctHt > 0 ? lineOf('cbct', cbctHt, rate, split) : null,
  };
}
