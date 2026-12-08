import { OrderType, type Prisma } from '@prisma/client';

/** Code of the refusal below; the frontend translates by code. */
export const QUOTATION_ELIGIBILITY_ERROR = {
  SUPPLEMENTAL_NOT_QUOTABLE: 'SUPPLEMENTAL_NOT_QUOTABLE',
} as const;

/**
 * The order columns the rule reads (the request is kept in the select for
 * the callers that already load it; the rule no longer needs it).
 */
export const QUOTABLE_ORDER_SELECT = {
  orderType: true,
  supplementalRequest: {
    select: { reviewStatus: true, coverageStatus: true },
  },
} satisfies Prisma.DentalOrderSelect;

export type QuotableOrder = Prisma.DentalOrderGetPayload<{
  select: typeof QUOTABLE_ORDER_SELECT;
}>;

/**
 * May a quotation be issued on this order? Only on an initial case (its
 * own workflow decides when). A supplemental child never gets a new quote
 * (REMAINDER-SPEC D8): a chargeable request is priced by an admin (its HT
 * price, TVA added at payment) and paid once on the child's fee rails; an
 * included refinement or a warranty is free. A child quoted before this
 * rule stays payable through that quote.
 */
export function isQuotable(order: QuotableOrder): boolean {
  return order.orderType === OrderType.initial;
}
