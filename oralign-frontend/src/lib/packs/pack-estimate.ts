/**
 * « Total estimé » of one case on the practitioner's pack catalogue
 * (/dashboard/packs): what a case costs in all, from the live settings.
 *
 * What the code charges (checked 2026-12-11, nothing here changes it):
 *   - the study (« Étude et plan de traitement 3D », the honoraires de
 *     traitement: CompanyBillingSettings.defaultTreatmentFee, HT) is paid
 *     on the order; the 3D plan cannot be prepared before it is paid
 *     (treatment-plan-gate.ts) unless the welcome gift waived it;
 *   - the CBCT supplement (cbctSupplementFee, HT) is added to that same
 *     charge when the practitioner attaches a CBCT to the order and the
 *     supplement is enabled (order-charge.ts);
 *   - the pack (its PackPrice, HT) is priced on the quote. Nothing paid on
 *     the order is taken off it: attachPack prices the quote from the pack
 *     price alone (quotation-payment-plan.service.ts). So the study comes
 *     ON TOP of the pack.
 * Each component is taxed on its own (TVA half-up to the millime) and the
 * components are summed, like the server (addTax per line). The droit de
 * timbre is added to each payment and stays out of the estimate.
 *
 * Pure: no React, no runtime import. The TVA maths come in as `split`
 * (lib/billing/tax-split `previewExclusiveSplit`), so `node --test` runs
 * it as it is:
 *   node --test src/lib/packs/pack-estimate.test.mjs
 */

/** A component split HT / TVA / TTC; TVA and TTC are null without a rate. */
export interface EstimateAmounts {
  ht: number;
  tva: number | null;
  ttc: number | null;
}

export type EstimateLineCode = 'pack' | 'study' | 'cbct';

export interface EstimateLine extends EstimateAmounts {
  code: EstimateLineCode;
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
  /** The currency the fees are charged in. */
  defaultCurrency?: string | null;
}

export interface CaseFeeLines {
  /** The study, null when no fee is configured. */
  study: EstimateLine | null;
  /** The CBCT supplement, null when it is off or not priced. */
  cbct: EstimateLine | null;
}

export interface PackCaseEstimate {
  /** The pack, then the study when there is one. */
  lines: EstimateLine[];
  /** Pack + study: the « Total estimé ». */
  total: EstimateAmounts;
  /** The CBCT supplement and the total with it; null when not offered. */
  withCbct: { line: EstimateLine; total: EstimateAmounts } | null;
}

/** `value × 1000` as an exact integer (same cleaning as tax-split). */
const toMillimes = (value: number): number => Math.round(Number((value * 1000).toPrecision(15)));
const fromMillimes = (m: number): number => m / 1000;

/** A money input as a positive amount, or 0 (null, blank, negative, NaN). */
function positiveAmount(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? fromMillimes(toMillimes(n)) : 0;
}

/** A usable TVA rate (0..100), or null when none is known. */
function usableRate(rate: number | string | null | undefined): number | null {
  if (rate === null || rate === undefined || rate === '') return null;
  const n = Number(rate);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
}

const currencyOf = (currency: string | null | undefined): string =>
  (currency ?? '').trim().toUpperCase() || 'TND';

function lineOf(
  code: EstimateLineCode,
  ht: number,
  rate: number | null,
  split: SplitFn,
): EstimateLine {
  if (rate === null) return { code, ht, tva: null, ttc: null };
  const taxed = split(ht, rate);
  return { code, ht: taxed.ht, tva: taxed.tva, ttc: taxed.ttc };
}

/** Σ of the lines, in millimes; TVA / TTC null as soon as one line lacks them. */
function sumOf(lines: EstimateAmounts[]): EstimateAmounts {
  let ht = 0;
  let tva: number | null = 0;
  let ttc: number | null = 0;
  for (const line of lines) {
    ht += toMillimes(line.ht);
    tva = tva === null || line.tva === null ? null : tva + toMillimes(line.tva);
    ttc = ttc === null || line.ttc === null ? null : ttc + toMillimes(line.ttc);
  }
  return {
    ht: fromMillimes(ht),
    tva: tva === null ? null : fromMillimes(tva),
    ttc: ttc === null ? null : fromMillimes(ttc),
  };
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

/** True when a case costs something on top of the pack (study or CBCT). */
export function hasCaseFees(fees: CaseFeeLines): boolean {
  return fees.study !== null || fees.cbct !== null;
}

/**
 * The estimate of one arch option of a pack: pack + study, and the same
 * with the CBCT supplement. Null when the pack does not offer that arch,
 * when the case has no fee on top of the pack (nothing to add), or when
 * the fees are not charged in the pack's currency (never summed across
 * currencies).
 *
 * `packTtc` is the TTC the API sent for the pack (the same half-up maths);
 * when present it is the pack line's TTC, so the total reads as the TTC
 * printed above it plus the fees.
 */
export function estimatePackCase(args: {
  packHt: number | null | undefined;
  packTtc?: number | null;
  packCurrency: string | null | undefined;
  settings: CaseFeeSettings | null | undefined;
  tvaRate: number | string | null | undefined;
  split: SplitFn;
}): PackCaseEstimate | null {
  const { packHt, packTtc, settings, split } = args;
  if (packHt === null || packHt === undefined || !Number.isFinite(Number(packHt))) return null;
  if (!settings || currencyOf(args.packCurrency) !== currencyOf(settings.defaultCurrency)) {
    return null;
  }
  const fees = caseFeeLines(settings, args.tvaRate, split);
  if (!hasCaseFees(fees)) return null;

  const rate = usableRate(args.tvaRate);
  const ht = Math.max(0, fromMillimes(toMillimes(Number(packHt))));
  const sentTtc = packTtc === null || packTtc === undefined ? NaN : Number(packTtc);
  const pack: EstimateLine =
    rate !== null && Number.isFinite(sentTtc) && toMillimes(sentTtc) >= toMillimes(ht)
      ? {
          code: 'pack',
          ht,
          tva: fromMillimes(toMillimes(sentTtc) - toMillimes(ht)),
          ttc: fromMillimes(toMillimes(sentTtc)),
        }
      : lineOf('pack', ht, rate, split);

  const lines = fees.study ? [pack, fees.study] : [pack];
  const total = sumOf(lines);
  return {
    lines,
    total,
    withCbct: fees.cbct ? { line: fees.cbct, total: sumOf([total, fees.cbct]) } : null,
  };
}
