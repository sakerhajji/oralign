import { OrderType, Prisma } from '@prisma/client';
import {
  addTax,
  dec,
  resolveTvaRate,
  round3,
  toAmount,
  tvaRate3,
  type NumLike,
} from '../../common/billing/tax-split';

/**
 * What an order charges on the fee rails, priced HT with TVA added per
 * component (owner decision 2026-12-03; REMAINDER-SPEC §D.1 task 2):
 *
 *   initial case   the treatment fee (settings, HT) + the order's CBCT
 *                  supplement snapshot (HT), each taxed on its own;
 *   supplemental   ONE line: the HT price an admin set on the request at
 *   child          approval (SupplementalOrderRequest.chargeHt).
 *
 * Each line is addTax(ht, rate3): TVA = round_half_up(HT x rate / 100, 3),
 * TTC = HT + TVA, and the due is the sum of the line TTCs (never the TVA of
 * a sum). The stamp and the retenue are not here: they belong to the
 * payment (payment-rules.ts resolvePaymentCharge, on `due`).
 *
 * The snapshot builders give the columns a LIVE settlement or declaration
 * writes beside the amounts (DentalOrder.treatmentFeeTvaRate / Ht / CbctHt,
 * or the card attempt's Payment.tvaRate / chargeHt / cbctHt), so the
 * facture later splits forward from what was actually charged.
 * linesFromSnapshot rebuilds the lines from those columns with the very
 * same rounding.
 *
 * Pure: no I/O, no Nest. Imports tax-split only.
 */

export type ChargeLineCode = 'treatment_fee' | 'cbct' | 'supplemental';

/** One taxed component of a charge. */
export interface ChargeLine {
  code: ChargeLineCode;
  ht: Prisma.Decimal;
  tva: Prisma.Decimal;
  ttc: Prisma.Decimal;
}

/** The treatment fee of an initial case, or the charge of a child. */
export type OrderChargeKind = 'treatment_fee' | 'supplemental_charge';

export interface OrderChargeDue {
  kind: OrderChargeKind;
  /** The rate applied to every line (3 decimals, 0..100). */
  tvaRate: number;
  lines: ChargeLine[];
  /** Σ line HT. */
  ht: Prisma.Decimal;
  /** Σ line TVA. */
  tva: Prisma.Decimal;
  /** Σ line TTC: what the payment settles (stamp excluded, before retenue). */
  due: Prisma.Decimal;
}

/** The order facts a charge is priced from. */
export interface OrderChargeSource {
  orderType: OrderType;
  /** The CBCT supplement snapshot (HT); initial cases only. */
  cbctFeeAmount: NumLike;
  /**
   * The child's request (its admin-set HT price). Optional so readers that
   * do not load the relation can still price an initial case.
   */
  supplementalRequest?: { chargeHt: NumLike } | null;
}

/** The settings a charge reads: the fee (HT) and the company TVA rate. */
export interface OrderChargeSettings {
  defaultTreatmentFee: NumLike;
  defaultTvaRate: NumLike;
}

/** The 3 DentalOrder columns of a charge's TVA snapshot. */
export interface OrderChargeSnapshot {
  treatmentFeeTvaRate: Prisma.Decimal;
  /** The fee or supplemental line HT; 0 when the fee line was omitted. */
  treatmentFeeHt: Prisma.Decimal;
  /** null when there is no CBCT. */
  treatmentFeeCbctHt: Prisma.Decimal | null;
}

/** The 3 Payment columns of a card attempt's TVA snapshot. */
export interface PaymentChargeSnapshot {
  tvaRate: Prisma.Decimal;
  chargeHt: Prisma.Decimal;
  cbctHt: Prisma.Decimal | null;
}

/** A stored snapshot as read from the order (or the Payment, renamed). */
export interface StoredChargeSnapshot {
  orderType: OrderType;
  treatmentFeeTvaRate: NumLike;
  treatmentFeeHt: NumLike;
  treatmentFeeCbctHt: NumLike;
}

/** One line as the API returns it (3-decimal numbers). */
export interface ChargeLineJson {
  code: ChargeLineCode;
  ht: number;
  tva: number;
  ttc: number;
}

const ZERO = new Prisma.Decimal(0);

/** A money input as the HT of a line: the millime, negatives read as 0. */
const htOf = (value: NumLike): Prisma.Decimal => {
  const d = round3(value);
  return d.isNegative() ? ZERO : d;
};

const isSet = (value: NumLike): boolean =>
  value !== null && value !== undefined && value !== '';

function line(code: ChargeLineCode, ht: NumLike, rate: NumLike): ChargeLine {
  const taxed = addTax(ht, rate);
  return { code, ht: taxed.ht, tva: taxed.tva, ttc: taxed.ttc };
}

/**
 * The lines of an initial case's fee: the fee line (omitted when the fee
 * HT is 0 and the CBCT is above 0, a CBCT-only charge), then the CBCT line
 * when the CBCT is above 0. Fee 0 and no CBCT: one fee line of 0.
 */
function initialLines(
  feeHt: Prisma.Decimal,
  cbctHt: Prisma.Decimal,
  rate: NumLike,
): ChargeLine[] {
  const lines: ChargeLine[] = [];
  if (!(feeHt.isZero() && cbctHt.gt(0))) {
    lines.push(line('treatment_fee', feeHt, rate));
  }
  if (cbctHt.gt(0)) lines.push(line('cbct', cbctHt, rate));
  return lines;
}

function sumLines(
  kind: OrderChargeKind,
  rate: Prisma.Decimal,
  lines: ChargeLine[],
): OrderChargeDue {
  const sum = (pick: (l: ChargeLine) => Prisma.Decimal): Prisma.Decimal =>
    lines.reduce((acc, l) => acc.plus(pick(l)), ZERO);
  return {
    kind,
    tvaRate: rate.toNumber(),
    lines,
    ht: sum((l) => l.ht),
    tva: sum((l) => l.tva),
    due: sum((l) => l.ttc),
  };
}

/** 'supplemental_charge' on a child, 'treatment_fee' on an initial case. */
export function orderChargeKind(orderType: OrderType): OrderChargeKind {
  return orderType === OrderType.initial
    ? 'treatment_fee'
    : 'supplemental_charge';
}

/**
 * The charge an order owes as the settings stand (LIVE pricing). null for a
 * child whose request has no price yet (chargeHt null): nothing can be
 * charged, the callers answer SUPPLEMENTAL_CHARGE_NOT_SET.
 *
 *   initial, 300 + 50 CBCT @ 19  -> 357 + 59.5 = 416.5
 *   initial, fee 0 + 50 CBCT     -> one CBCT line, 59.5
 *   child, chargeHt 120 @ 19     -> one supplemental line, 142.8
 *
 * Whether the order may be charged at all (initial vs approved chargeable
 * child, abandoned, quoted) is order-kind.ts assertOrderChargeApplies.
 */
export function orderChargeDue(
  order: OrderChargeSource,
  settings: OrderChargeSettings,
): OrderChargeDue | null {
  const rate = tvaRate3(settings.defaultTvaRate);
  if (order.orderType !== OrderType.initial) {
    const chargeHt = order.supplementalRequest?.chargeHt;
    if (!isSet(chargeHt)) return null;
    return sumLines('supplemental_charge', rate, [
      line('supplemental', htOf(chargeHt), rate),
    ]);
  }
  return sumLines(
    'treatment_fee',
    rate,
    initialLines(
      htOf(settings.defaultTreatmentFee),
      htOf(order.cbctFeeAmount),
      rate,
    ),
  );
}

/** The main (fee or supplemental) line HT, 0 when it was omitted. */
function mainHt(d: OrderChargeDue): Prisma.Decimal {
  return (
    d.lines.find((l) => l.code === 'treatment_fee' || l.code === 'supplemental')
      ?.ht ?? ZERO
  );
}

/** The CBCT line HT, null when there is none. */
function cbctHtOf(d: OrderChargeDue): Prisma.Decimal | null {
  return d.lines.find((l) => l.code === 'cbct')?.ht ?? null;
}

/**
 * The 3 DentalOrder snapshot columns of a live charge, written beside the
 * fee amounts by every live settlement or declaration (all three, always:
 * SQL CHECK DentalOrder_fee_snapshot_check).
 */
export function chargeSnapshot(d: OrderChargeDue): OrderChargeSnapshot {
  return {
    treatmentFeeTvaRate: new Prisma.Decimal(d.tvaRate),
    treatmentFeeHt: mainHt(d),
    treatmentFeeCbctHt: cbctHtOf(d),
  };
}

/**
 * The 3 Payment snapshot columns of a treatment_fee card attempt, copied
 * onto the order at settlement (SQL CHECK Payment_fee_snapshot_check).
 */
export function paymentSnapshot(d: OrderChargeDue): PaymentChargeSnapshot {
  const s = chargeSnapshot(d);
  return {
    tvaRate: s.treatmentFeeTvaRate,
    chargeHt: s.treatmentFeeHt,
    cbctHt: s.treatmentFeeCbctHt,
  };
}

/**
 * The order columns of a settled card attempt's snapshot: the Payment's 3
 * columns renamed, NULLS INCLUDED (an attempt opened while prices were TTC
 * leaves the order's snapshot null = legacy).
 */
export function orderSnapshotOfPayment(payment: {
  tvaRate: Prisma.Decimal | null;
  chargeHt: Prisma.Decimal | null;
  cbctHt: Prisma.Decimal | null;
}): {
  treatmentFeeTvaRate: Prisma.Decimal | null;
  treatmentFeeHt: Prisma.Decimal | null;
  treatmentFeeCbctHt: Prisma.Decimal | null;
} {
  return {
    treatmentFeeTvaRate: payment.tvaRate,
    treatmentFeeHt: payment.chargeHt,
    treatmentFeeCbctHt: payment.cbctHt,
  };
}

/**
 * True when the order holds a TVA snapshot (priced HT). false = legacy:
 * priced while prices were TTC, or nothing declared yet.
 */
export function hasChargeSnapshot(s: {
  treatmentFeeTvaRate?: NumLike;
  treatmentFeeHt?: NumLike;
}): boolean {
  return isSet(s.treatmentFeeTvaRate) && isSet(s.treatmentFeeHt);
}

/**
 * The lines rebuilt from a stored snapshot (getDue paid/awaiting, the
 * facture), with the same rounding as orderChargeDue. [] when there is no
 * snapshot (legacy TTC figures: never split them forward).
 */
export function linesFromSnapshot(s: StoredChargeSnapshot): ChargeLine[] {
  if (!hasChargeSnapshot(s)) return [];
  const rate = tvaRate3(s.treatmentFeeTvaRate);
  if (s.orderType !== OrderType.initial) {
    return [line('supplemental', htOf(s.treatmentFeeHt), rate)];
  }
  return initialLines(htOf(s.treatmentFeeHt), htOf(s.treatmentFeeCbctHt), rate);
}

/**
 * The whole charge rebuilt from a stored snapshot (rate, lines, HT, TVA,
 * due), or null without one. The due equals the settled amount of a fee
 * written live (cash + retenue - stamp).
 */
export function orderChargeFromSnapshot(
  s: StoredChargeSnapshot,
): OrderChargeDue | null {
  if (!hasChargeSnapshot(s)) return null;
  return sumLines(
    orderChargeKind(s.orderType),
    tvaRate3(s.treatmentFeeTvaRate),
    linesFromSnapshot(s),
  );
}

/** A line as JSON numbers (3 decimals). */
export function chargeLineJson(l: ChargeLine): ChargeLineJson {
  return {
    code: l.code,
    ht: toAmount(l.ht),
    tva: toAmount(l.tva),
    ttc: toAmount(l.ttc),
  };
}

/** A snapshot rate column as a JSON number (3 decimals), null kept. */
export function snapshotRate(value: NumLike): number | null {
  if (!isSet(value)) return null;
  return Number(dec(value).toDecimalPlaces(3).toFixed(3));
}

/** The order facts a settled fee's facture split reads. */
export interface FeeInvoiceSplitSource {
  treatmentFeeTvaRate: NumLike;
  treatmentFeeHt: NumLike;
  treatmentFeeCbctHt: NumLike;
  /** The CBCT supplement snapshot (HT since the switch, TTC before). */
  cbctFeeAmount: NumLike;
}

/**
 * The rate and the CBCT share (TTC) of a settled fee's facture (the FAC and
 * the fallback receipt), never a time rule:
 *   - with a TVA snapshot (priced HT): the snapshot's rate, and the CBCT
 *     HT taxed forward at it (addTax), so each line splits back to its
 *     exact HT;
 *   - without (legacy, priced while prices included TVA): the live
 *     company rate, and the stored CBCT supplement as it was charged
 *     (TTC in that era).
 * The main line is the settled amount minus the CBCT share.
 */
export function feeInvoiceSplit(
  order: FeeInvoiceSplitSource,
  liveRate: NumLike,
): { tvaRate: number; cbctTtc: Prisma.Decimal } {
  if (hasChargeSnapshot(order)) {
    const rate = snapshotRate(order.treatmentFeeTvaRate) ?? 0;
    const cbctHt = htOf(order.treatmentFeeCbctHt);
    return {
      tvaRate: rate,
      cbctTtc: cbctHt.gt(0) ? addTax(cbctHt, rate).ttc : ZERO,
    };
  }
  return {
    tvaRate: resolveTvaRate(null, liveRate),
    cbctTtc: htOf(order.cbctFeeAmount),
  };
}
