/**
 * Pure line builders of the admin invoice form (invoice-form.tsx): what a
 * catalogue pack, an order's quote or its treatment fee puts on a new
 * line, in the form's pricing mode (`pricesIncludeTax`: lines typed TTC,
 * else HT). Since prices are HT (owner decision 2026-12-03):
 *
 *   - a pack price is HT: an HT line takes it as is, a TTC line with the
 *     TVA added at the invoice rate;
 *   - a quote is billed for what is still to invoice, at the QUOTE's rate:
 *     its TTC left in TTC mode; in HT mode its HT left (subTotalHt minus
 *     what the order's invoices already carry HT), which only an HT quote
 *     has, so a legacy TTC quote is refused there (never derived
 *     backwards: the old « net from gross » guess is gone);
 *   - the treatment fee is a TTC amount: TTC mode only, at the fee's own
 *     TVA snapshot when it has one.
 *
 * Type imports only (the TVA maths come in as `ttcOf`, the caller passes
 * lib/billing/tax-split's preview), so `node --test` runs it as is: see
 * invoice-line-builders.test.mjs.
 */
import type { InvoiceClientMatch, InvoiceClientOrderHtFields } from '@/lib/types';

/** An order of the customer lookup, with the HT fields of REMAINDER-SPEC §C12. */
export type InvoiceOrder = InvoiceClientMatch['orders'][number] & InvoiceClientOrderHtFields;

/** Why a line cannot be added in the form's mode. */
export type LineRefusal = 'ttc_amount_needs_ttc_mode';

/** The dictionary key of the toast that explains a refusal. */
export const LINE_REFUSAL_KEY: Record<LineRefusal, string> = {
  ttc_amount_needs_ttc_mode: 'taxBasis.invoices.ttcQuoteNeedsTtcMode',
};

/** What an order (quote or fee) puts on a line, and the figures its toast quotes. */
export type OrderLine =
  | {
      ok: true;
      /** The basis of every amount below: the form's mode. */
      basis: 'ttc' | 'ht';
      unitPrice: number;
      /** The line's own rate; undefined = the invoice's rate. */
      tvaRate: number | undefined;
      total: number;
      invoiced: number;
      remaining: number;
    }
  | { ok: false; reason: LineRefusal };

/** A Decimal (number or string) as integer millimes; anything else is 0. */
const millimes = (value: unknown): number => {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? Math.round(parsed * 1000) : 0;
};

const fromMillimes = (value: number): number => value / 1000;

/** A TVA rate the server would take (0 to 100), else undefined. */
function lineRate(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const rate = Number(value);
  return Number.isFinite(rate) && rate >= 0 && rate <= 100 ? rate : undefined;
}

/** total − invoiced, never below 0, with both figures for the toast. */
function leftToInvoice(total: unknown, invoiced: unknown) {
  const totalM = Math.max(0, millimes(total));
  const invoicedM = Math.max(0, millimes(invoiced));
  return {
    total: fromMillimes(totalM),
    invoiced: fromMillimes(invoicedM),
    remaining: fromMillimes(Math.max(0, totalM - invoicedM)),
  };
}

/**
 * A catalogue pack's line: its HT price, and the TTC at the invoice rate
 * (`ttcOf`, half-up to the millime as a quote prices it). The unit price
 * is the TTC in TTC mode, the HT otherwise.
 */
export function packLine(args: {
  priceHt: number | string | null | undefined;
  formRate: number;
  pricesIncludeTax: boolean;
  ttcOf: (ht: number, rate: number) => number;
}): { unitPrice: number; ht: number; ttc: number } {
  const ht = fromMillimes(Math.max(0, millimes(args.priceHt)));
  const ttc = args.ttcOf(ht, args.formRate);
  return { unitPrice: args.pricesIncludeTax ? ttc : ht, ht, ttc };
}

/**
 * Bill an order's quote: what is still to invoice, at the quote's rate.
 * TTC mode: the quote's TTC minus what the order's other invoices carry
 * TTC (any quote). HT mode: the quote's subTotalHt minus what they carry
 * HT, for an HT quote only; a legacy TTC quote (or an older API that
 * does not say) is refused. The treatment-fee facture also points at the
 * order but is not part of the quote: the server leaves it out of both
 * invoiced figures.
 */
export function quoteLine(order: InvoiceOrder, pricesIncludeTax: boolean): OrderLine {
  const quote = order.quotation;
  const tvaRate = lineRate(quote?.tvaRate);
  if (pricesIncludeTax) {
    return {
      ok: true,
      basis: 'ttc',
      tvaRate,
      ...withUnit(leftToInvoice(quote?.totalTtc, order.quoteInvoicedTotal)),
    };
  }
  const subTotalHt = quote?.subTotalHt;
  if (quote?.pricesIncludeTax !== false || subTotalHt === null || subTotalHt === undefined) {
    return { ok: false, reason: 'ttc_amount_needs_ttc_mode' };
  }
  return {
    ok: true,
    basis: 'ht',
    tvaRate,
    ...withUnit(leftToInvoice(subTotalHt, order.quoteInvoicedHt)),
  };
}

/**
 * Bill an order's treatment fee (+ CBCT): the fee due, TTC, minus what
 * its facture(s) already carry. TTC mode only (the fee is a TTC amount);
 * the line takes the fee's TVA snapshot when it has one, else the
 * invoice's rate.
 */
export function feeLine(order: InvoiceOrder, pricesIncludeTax: boolean): OrderLine {
  if (!pricesIncludeTax) return { ok: false, reason: 'ttc_amount_needs_ttc_mode' };
  return {
    ok: true,
    basis: 'ttc',
    tvaRate: lineRate(order.treatmentFeeTvaRate),
    ...withUnit(leftToInvoice(order.treatmentFeeDue, order.feeInvoicedTotal)),
  };
}

/** The line's unit price is what is left to invoice. */
function withUnit(figures: { total: number; invoiced: number; remaining: number }) {
  return { ...figures, unitPrice: figures.remaining };
}
