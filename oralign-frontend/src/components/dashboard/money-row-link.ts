/**
 * Where a row of the doctor's money popups ("Outstanding balance", "Paid
 * orders") leads, and what names it.
 *
 *   quote                the order opens on its Quote tab, the row is named
 *                        by the quote's pack;
 *   supplemental_charge  a paid supplemental request has no quote: the child
 *                        opens on its default tab (its charge banner sits
 *                        above every tab), the row is named by its kind
 *                        (« Remplacement d’aligneurs »…).
 *
 * Pure (no React, no runtime import) so `node --test` runs it directly:
 *   node --test src/components/dashboard/money-row-link.test.mjs
 */
import type { DoctorOutstandingOrder } from '@/lib/api/dashboard.service';

type MoneyRowRef = Pick<
  DoctorOutstandingOrder,
  'orderId' | 'orderType' | 'source' | 'packName'
>;

const isCharge = (row: Pick<MoneyRowRef, 'source'>): boolean =>
  row.source === 'supplemental_charge';

/** The order page a row opens. */
export function moneyRowHref(row: Pick<MoneyRowRef, 'orderId' | 'source'>): string {
  const base = `/dashboard/orders/${row.orderId}`;
  return isCharge(row) ? base : `${base}?tab=quote`;
}

/**
 * What the pack column shows: the quote's pack, or the kind of a charge
 * row (`supplemental.type.*`); null when neither is known.
 */
export function moneyRowLabel(
  row: MoneyRowRef,
  t: (key: string) => string,
): string | null {
  if (row.packName) return row.packName;
  if (isCharge(row) && row.orderType) {
    return t(`supplemental.type.${row.orderType}`);
  }
  return null;
}
