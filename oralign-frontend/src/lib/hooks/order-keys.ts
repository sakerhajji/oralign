/**
 * React Query keys of the order screens, kept apart from the hooks
 * (use-orders.ts re-exports them) so the supplemental and payment hooks
 * share them without importing each other, and so `node --test` loads
 * this module as is (type imports only): see order-keys.test.mjs.
 */
import type { DentalOrder, OrderFilterParams } from '@/lib/types';

export const orderKeys = {
  all: ['orders'] as const,
  lists: () => [...orderKeys.all, 'list'] as const,
  list: (params?: OrderFilterParams) => [...orderKeys.lists(), params] as const,
  details: () => [...orderKeys.all, 'detail'] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
  files: (id: string) => [...orderKeys.detail(id), 'files'] as const,
  history: (id: string) => [...orderKeys.detail(id), 'history'] as const,
  /** Rendered treatment-fee invoice PDF for an order, per language. */
  treatmentFeeInvoicePdf: (id: string, lang: string) =>
    [...orderKeys.detail(id), 'treatment-fee-invoice-pdf', lang] as const,
  /**
   * GET /orders/:id/treatment-fee/due (useOrderChargeDue appends the
   * order's feeVersion). Under detail(id): reloading the order reloads it.
   */
  chargeDue: (id: string) => [...orderKeys.detail(id), 'treatment-fee-due'] as const,
};

/**
 * Root of the supplemental-request queries (`supplementalOrderKeys.all` in
 * use-supplemental-orders.ts). Spelled out rather than imported: that
 * module imports `orderKeys`, and an order status change, delete or fee
 * write must refresh both (a request card shows its charge).
 */
export const SUPPLEMENTAL_ORDERS_KEY = ['supplemental-orders'] as const;

/** The order columns a charge's figures depend on (feeVersion). */
export type FeeVersionInput = Pick<
  DentalOrder,
  | 'status'
  | 'treatmentFeePaymentStatus'
  | 'treatmentFeePaidAt'
  | 'treatmentFeeDeclaredAt'
  | 'supplementalCharge'
>;

/**
 * One string that changes whenever what the order charges may have
 * changed: its status, the fee's payment status, paid and declared
 * instants, and a supplemental charge's status and HT price. Part of the
 * due query's key, so a new order payload refetches the due at once.
 */
export function feeVersion(order: Partial<FeeVersionInput>): string {
  const charge = order.supplementalCharge ?? null;
  return [
    order.status ?? '',
    order.treatmentFeePaymentStatus ?? '',
    order.treatmentFeePaidAt ?? '',
    order.treatmentFeeDeclaredAt ?? '',
    charge?.status ?? '',
    charge?.ht ?? '',
  ].join('|');
}
