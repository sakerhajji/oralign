// Run: node --test src/components/dashboard/money-kpi-footers.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The doctor's money cards add the paid supplemental charges to their
// amounts while the case counts leave the children out: a footer never
// says « 0 impayée(s) » under a debt, nor « Aucune commande payée » under
// money collected.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { outstandingFooter, paidFooter } from './money-kpi-footers.ts';

describe('outstandingFooter', () => {
  it('is all clear when nothing is owed', () => {
    assert.equal(outstandingFooter({ unpaidDebt: 0, unpaidCases: 0 }), 'all_clear');
  });

  it('counts the unpaid cases under a debt that has some', () => {
    assert.equal(outstandingFooter({ unpaidDebt: 1500, unpaidCases: 2 }), 'count');
    // A case and a child charge owed: the case count still reads true.
    assert.equal(outstandingFooter({ unpaidDebt: 1642.8, unpaidCases: 1 }), 'count');
  });

  it('never shows « 0 impayée(s) » under a supplemental charge owed alone', () => {
    // One payable replacement charge (120 HT → 142,800 TTC), every quote paid.
    assert.equal(outstandingFooter({ unpaidDebt: 142.8, unpaidCases: 0 }), 'detail');
  });
});

describe('paidFooter', () => {
  it('shows what was collected on paid cases', () => {
    assert.equal(paidFooter({ collected: 3000, paidCases: 1 }), 'collected');
  });

  it('shows a paid supplemental charge even when no case is paid', () => {
    assert.equal(paidFooter({ collected: 142.8, paidCases: 0 }), 'collected');
  });

  it('is empty when nothing came in', () => {
    assert.equal(paidFooter({ collected: 0, paidCases: 0 }), 'empty');
  });
});
