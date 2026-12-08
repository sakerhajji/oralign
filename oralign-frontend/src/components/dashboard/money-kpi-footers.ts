/**
 * The footers of the doctor's two money cards (« Solde dû », « Commandes
 * payées »). Their amounts include the charges of paid supplemental
 * requests (child orders), but the case counts (`orders.unpaid`,
 * `orders.paid`) count initial cases only, so a footer never puts a case
 * count next to money that is a child's charge alone:
 *
 *   outstanding  all_clear  nothing is owed
 *                count      « Cliquez pour le détail — {count} impayée(s) »
 *                detail     owed, but no unpaid CASE: a supplemental
 *                           charge only, the popup lists it (no count)
 *   paid         collected  « Encaissé : {amount} » whenever money came in,
 *                           a paid supplemental charge with no paid case
 *                           included
 *                empty      nothing collected
 *
 * Pure (no React, no runtime import) so `node --test` runs it directly:
 *   node --test src/components/dashboard/money-kpi-footers.test.mjs
 */

export interface MoneyKpiFigures {
  /** revenue.unpaidDebt: quotes and supplemental charges still owed. */
  unpaidDebt: number;
  /** revenue.collected: quotes and supplemental charges paid. */
  collected: number;
  /** orders.unpaid: initial cases with an unpaid quote. */
  unpaidCases: number;
  /** orders.paid: initial cases whose quote is paid in full. */
  paidCases: number;
}

export type OutstandingFooter = 'all_clear' | 'count' | 'detail';
export type PaidFooter = 'collected' | 'empty';

export function outstandingFooter(
  figures: Pick<MoneyKpiFigures, 'unpaidDebt' | 'unpaidCases'>,
): OutstandingFooter {
  if (!(figures.unpaidDebt > 0)) return 'all_clear';
  return figures.unpaidCases > 0 ? 'count' : 'detail';
}

export function paidFooter(
  figures: Pick<MoneyKpiFigures, 'collected' | 'paidCases'>,
): PaidFooter {
  return figures.paidCases > 0 || figures.collected > 0 ? 'collected' : 'empty';
}
