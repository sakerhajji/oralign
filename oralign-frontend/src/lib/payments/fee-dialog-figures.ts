/**
 * Which figures the treatment-fee dialog shows, and which cash it sends
 * back as `expectedCash`, for an initial order's fee or a supplemental
 * child's charge (REMAINDER-SPEC §D.3 task 4, §C2):
 *
 *   stored    paid (or waived by the gift): what was recorded, read-only
 *   kept      a declaration awaiting the lab, on a path the server keeps
 *             its amounts on (receipt replacement, an admin's transfer
 *             without receipt, an admin's record): read-only
 *   declared  an admin's record over a refused declaration, its figures
 *             chosen (`amountSource: 'refused_declaration'`)
 *   live      everything else: GET …/treatment-fee/due's figures, the
 *             cash with or without the retenue as the payer ticks it
 *
 * The frontend never sums a cash of its own: `expectedCash` is one of the
 * server's figures (due.cash.*, the stored or the declared cash), so a
 * charge that moved meanwhile answers 409 PAYMENT_CHARGE_CHANGED instead
 * of a silent mischarge. The HT lines come from the server only.
 *
 * Pure (type imports only), so `node --test` runs it as is: see
 * fee-dialog-figures.test.mjs.
 */
import type {
  ChargeBasis,
  DentalOrder,
  FeeRecordAmountSource,
  OrderChargeLine,
  OrderChargeView,
  PaymentRecordStatus,
} from '@/lib/types';

/** Why the dialog opens (TreatmentFeePaymentDialog's FeeDialogMode). */
export type FeeFiguresMode = 'pay' | 'replace' | 'resubmit';

/** The method picked (TreatmentFeePaymentDialog's MethodKey). */
export type FeeFiguresMethod = 'card' | 'bank_transfer' | 'record_transfer' | 'cash' | 'cheque';

export type FeeFiguresSource = 'stored' | 'live' | 'kept' | 'declared';

/** The order columns the figures read (a DentalOrder fits). */
export type FeeFiguresOrder = Partial<
  Pick<
    DentalOrder,
    | 'treatmentFeePaidAt'
    | 'treatmentFeeAmount'
    | 'treatmentFeeWithholdingAmount'
    | 'treatmentFeeStampAmount'
    | 'feeBasis'
    | 'welcomeGift'
  >
> & {
  /** The fee's payment status, as the enum or its wire string. */
  treatmentFeePaymentStatus?: PaymentRecordStatus | `${PaymentRecordStatus}` | null;
};

export interface FeeDialogFiguresInput {
  order: FeeFiguresOrder;
  /** useOrderChargeDue's data; undefined while it loads or when not fetched (a paid fee). */
  due: OrderChargeView | null | undefined;
  mode: FeeFiguresMode;
  method: FeeFiguresMethod | null;
  /** The payer's retenue tick. */
  applyWithholding: boolean;
  /** An admin's record over a refused declaration: the figures chosen; null = not yet. */
  recordSource?: FeeRecordAmountSource | null;
}

export interface FeeDialogFigures {
  source: FeeFiguresSource;
  /** What the payment settles, TTC (stamp and retenue excluded); null while unknown or nothing payable. */
  due: number | null;
  /** The droit de timbre added; null while unknown. */
  stamp: number | null;
  /** The retenue kept back (0 without one); null while unknown. */
  withholding: number | null;
  /** due + stamp − retenue: what changes hands; null while unknown. */
  cash: number | null;
  /** The HT lines, from the server only: [] for a legacy figure, while unknown, or nothing due. */
  lines: OrderChargeLine[];
  /** The basis of the figures shown (PriceIncludesTaxNote's `basis`). */
  basis: ChargeBasis;
  /** The payer may change the retenue choice (live figures only). */
  withholdingEditable: boolean;
  /**
   * The retenue choice to send: the stored one on kept / declared figures,
   * the tick on live ones (false when the server does not allow it).
   */
  applyWithholding: boolean;
  /**
   * An admin's record over a refused declaration whose cash or stamp
   * differs from the live one: the admin must choose (`recordSource`)
   * before submitting.
   */
  needsSourceChoice: boolean;
  /** The `amountSource` to send; null = leave it out (the server's 'live'). */
  amountSource: FeeRecordAmountSource | null;
  /** The cash shown, sent as `expectedCash`; null for the card (checked at checkout) or while unknown. */
  expectedCash: number | null;
}

/** A money value as a number (the API may send a decimal string); null when absent. */
function money(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

const millimes = (value: number | null): number => Math.round((value ?? 0) * 1000);

/** Two amounts equal to the millime (null equals null only). */
function sameMoney(a: number | null, b: number | null): boolean {
  if (a === null || b === null) return a === b;
  return millimes(a) === millimes(b);
}

type Amounts = Pick<FeeDialogFigures, 'due' | 'stamp' | 'withholding' | 'cash' | 'applyWithholding'>;

const UNKNOWN: Amounts = { due: null, stamp: null, withholding: null, cash: null, applyWithholding: false };

const isStoredView = (view: OrderChargeView | null | undefined): view is OrderChargeView =>
  !!view && (view.status === 'paid' || view.status === 'awaiting');

/**
 * What was recorded or declared: the order's own columns (cash, retenue,
 * stamp; due = cash + retenue − stamp), else the due view's stored block.
 */
function storedAmounts(order: FeeFiguresOrder, view: OrderChargeView | null | undefined): Amounts {
  const cash = money(order.treatmentFeeAmount);
  if (cash !== null) {
    const withholding = money(order.treatmentFeeWithholdingAmount) ?? 0;
    const stamp = money(order.treatmentFeeStampAmount) ?? 0;
    return {
      due: (millimes(cash) + millimes(withholding) - millimes(stamp)) / 1000,
      stamp,
      withholding,
      cash,
      applyWithholding: withholding > 0,
    };
  }
  const stored = isStoredView(view) ? view.stored : null;
  if (!stored || stored.cash === null) return UNKNOWN;
  const withholding = stored.withholding ?? 0;
  const stamp = stored.stamp ?? 0;
  return {
    due:
      stored.settled ??
      view?.due ??
      (millimes(stored.cash) + millimes(withholding) - millimes(stamp)) / 1000,
    stamp,
    withholding,
    cash: stored.cash,
    applyWithholding: stored.applyWithholding || withholding > 0,
  };
}

/** The view's lines and basis for stored figures; the order's feeBasis without a view. */
function storedLinesAndBasis(
  order: FeeFiguresOrder,
  view: OrderChargeView | null | undefined,
): Pick<FeeDialogFigures, 'lines' | 'basis'> {
  if (isStoredView(view)) {
    return { lines: view.lines ?? [], basis: view.basis ?? order.feeBasis ?? 'ttc' };
  }
  return { lines: [], basis: order.feeBasis ?? 'ttc' };
}

/** The live figures of a payable / refused view, the retenue as ticked (if allowed). */
function liveAmounts(view: OrderChargeView | null | undefined, applyWithholding: boolean): Amounts {
  if (!view || (view.status !== 'payable' && view.status !== 'refused') || !view.cash) {
    return { ...UNKNOWN, applyWithholding };
  }
  const { cash } = view;
  const apply = applyWithholding && cash.withholdingAllowed && cash.withWithholding !== null;
  return {
    due: view.due,
    stamp: view.stamp,
    withholding: apply ? (cash.withholdingAmount ?? 0) : 0,
    cash: apply ? cash.withWithholding : cash.withoutWithholding,
    applyWithholding: apply,
  };
}

function figures(
  source: FeeFiguresSource,
  amounts: Amounts,
  rest: Pick<FeeDialogFigures, 'lines' | 'basis'> &
    Partial<Pick<FeeDialogFigures, 'withholdingEditable' | 'needsSourceChoice' | 'amountSource'>>,
  method: FeeFiguresMethod | null,
  sendsCash: boolean,
): FeeDialogFigures {
  return {
    source,
    ...amounts,
    lines: rest.lines,
    basis: rest.basis,
    withholdingEditable: rest.withholdingEditable ?? false,
    needsSourceChoice: rest.needsSourceChoice ?? false,
    amountSource: rest.amountSource ?? null,
    expectedCash: sendsCash && method !== 'card' ? amounts.cash : null,
  };
}

/** The figures the fee dialog shows and the cash it sends (see the module doc). */
export function feeDialogFigures(input: FeeDialogFiguresInput): FeeDialogFigures {
  const { order, due: view, mode, method } = input;

  // Waived by the welcome gift: nothing to pay (the server refuses any payment).
  if (order.welcomeGift || view?.status === 'waived') {
    const zero = { due: 0, stamp: 0, withholding: 0, cash: 0, applyWithholding: false };
    return figures('stored', zero, { lines: [], basis: 'ttc' }, method, false);
  }

  // Paid: the recorded figures, nothing to send.
  if (order.treatmentFeePaidAt || view?.status === 'paid') {
    return figures('stored', storedAmounts(order, view), storedLinesAndBasis(order, view), method, false);
  }

  // A declaration awaiting the lab, on a path whose amounts the server keeps
  // (no method picked yet: what is awaiting is what the dialog shows; the
  // dialog then offers only those paths, cash, cheque and card being
  // refused as in progress).
  const awaiting = order.treatmentFeePaymentStatus === 'awaiting_confirmation' || view?.status === 'awaiting';
  const keptPath =
    mode === 'replace' || method === null || method === 'bank_transfer' || method === 'record_transfer';
  if (awaiting && keptPath) {
    return figures('kept', storedAmounts(order, view), storedLinesAndBasis(order, view), method, true);
  }

  const live = liveAmounts(view, input.applyWithholding);
  const liveRest = {
    lines: view && (view.status === 'payable' || view.status === 'refused') ? (view.lines ?? []) : [],
    basis: view?.basis ?? ('ht' as ChargeBasis),
    withholdingEditable: true,
  };

  // An admin's record over a refused declaration: its figures or the live ones.
  const declared = view?.status === 'refused' ? view.declared : null;
  if (method === 'record_transfer' && declared && live.cash !== null) {
    const differs = !sameMoney(declared.cash, live.cash) || !sameMoney(declared.stamp, live.stamp);
    if (differs) {
      const recordSource = input.recordSource ?? null;
      if (recordSource === 'refused_declaration') {
        const withholding = declared.withholding ?? 0;
        const amounts: Amounts = {
          due: declared.settled,
          stamp: declared.stamp,
          withholding,
          cash: declared.cash,
          applyWithholding: withholding > 0,
        };
        return figures(
          'declared',
          amounts,
          { lines: [], basis: declared.basis, needsSourceChoice: true, amountSource: recordSource },
          method,
          true,
        );
      }
      return figures(
        'live',
        live,
        { ...liveRest, needsSourceChoice: true, amountSource: recordSource },
        method,
        true,
      );
    }
  }

  return figures('live', live, liveRest, method, true);
}
