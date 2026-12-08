// Run: node --test src/components/orders/supplemental/supplemental-charge-picks.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// The admin prices a paid supplemental request from the billing settings'
// HT tariffs: the picks multiply the tariff by what the request asks for
// (REMAINDER-SPEC §E.4), drop what is not configured, and their labels
// exist in both app languages.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { supplementalOrdersDomainDict } from '../../../lib/i18n/dict.supplemental-orders-domain.ts';
import {
  chargeAmountInput,
  chargePicks,
  holdsChargePick,
  sameChargeAmount,
} from './supplemental-charge-picks.ts';

const TARIFFS = {
  refinementTwoArchesFee: 600,
  refinementSingleArchFee: 350,
  replacementAlignerFee: 60,
  retainersFee: 150,
  transferTemplateFee: 80,
};

const replacement = ({ from = 4, to = 6, quantity = 1, arch = 'both' } = {}) => ({
  kind: 'replacement',
  order: { archTreatment: arch },
  request: { quantity, replacementFromAligner: from, replacementToAligner: to },
});

const amounts = (picks) => picks.map((p) => [p.id, p.amount]);

describe('chargePicks — replacement', () => {
  it('prices aligners 4 to 6, both arches, one copy: 3 × 1 × 2 × 60 = 360', () => {
    const picks = chargePicks(replacement(), TARIFFS);
    assert.deepEqual(amounts(picks), [
      ['replacement_count', 360],
      ['replacement_one', 60],
      ['retainers', 150],
    ]);
    assert.deepEqual(picks[0].vars, { aligners: 3, copies: 1, arches: 2 });
    assert.equal(picks[0].labelKey, 'supplemental.charge.pick.replacementCount');
  });

  it('counts copies per aligner: two copies → 720', () => {
    assert.equal(chargePicks(replacement({ quantity: 2 }), TARIFFS)[0].amount, 720);
  });

  it('counts one arch when the child treats one arch: 180', () => {
    assert.equal(chargePicks(replacement({ arch: 'upper' }), TARIFFS)[0].amount, 180);
    assert.equal(chargePicks(replacement({ arch: null }), TARIFFS)[0].amount, 180);
  });

  it('reads a missing or reversed range as one aligner, a missing quantity as one copy', () => {
    const noRange = chargePicks(replacement({ from: null, to: null, quantity: null }), TARIFFS);
    assert.deepEqual(noRange[0].vars, { aligners: 1, copies: 1, arches: 2 });
    assert.equal(noRange[0].amount, 120);
    const reversed = chargePicks(replacement({ from: 6, to: 4, arch: 'lower' }), TARIFFS);
    assert.deepEqual(reversed[0].vars, { aligners: 1, copies: 1, arches: 1 });
  });

  it('drops the « one aligner » pick when it equals the first', () => {
    const picks = chargePicks(replacement({ from: 5, to: 5, arch: 'upper' }), TARIFFS);
    assert.deepEqual(amounts(picks), [
      ['replacement_count', 60],
      ['retainers', 150],
    ]);
  });

  it('stays exact to the millime', () => {
    const picks = chargePicks(replacement({ from: 1, to: 3, arch: 'both' }), {
      replacementAlignerFee: 33.333,
    });
    assert.equal(picks[0].amount, 199.998);
    assert.equal(picks[1].amount, 33.333);
  });
});

describe('chargePicks — transfer template and refinement', () => {
  it('prices 2 trays × 2 arches at 4 × the tariff', () => {
    const picks = chargePicks(
      { kind: 'transfer_template', order: { archTreatment: 'both' }, request: { quantity: 2 } },
      TARIFFS,
    );
    assert.deepEqual(amounts(picks), [
      ['transfer_count', 320],
      ['transfer_one', 80],
      ['retainers', 150],
    ]);
    assert.deepEqual(picks[0].vars, { trays: 2, arches: 2 });
  });

  it('drops the single-tray pick for one tray on one arch', () => {
    const picks = chargePicks(
      { kind: 'transfer_template', order: { archTreatment: 'lower' }, request: { quantity: null } },
      TARIFFS,
    );
    assert.deepEqual(amounts(picks), [
      ['transfer_count', 80],
      ['retainers', 150],
    ]);
  });

  it('offers the refinement of the child’s arches first', () => {
    const both = chargePicks({ kind: 'additional_aligners', order: { archTreatment: 'both' }, request: {} }, TARIFFS);
    assert.deepEqual(amounts(both), [
      ['refinement_two', 600],
      ['refinement_one', 350],
      ['retainers', 150],
    ]);
    const upper = chargePicks({ kind: 'additional_aligners', order: { archTreatment: 'upper' }, request: {} }, TARIFFS);
    assert.deepEqual(amounts(upper), [
      ['refinement_one', 350],
      ['refinement_two', 600],
      ['retainers', 150],
    ]);
  });
});

describe('chargePicks — tariffs not configured', () => {
  it('drops every pick whose tariff is 0 or absent', () => {
    assert.deepEqual(chargePicks(replacement(), {}), []);
    const picks = chargePicks(replacement(), { replacementAlignerFee: 0, retainersFee: '150.000' });
    assert.deepEqual(amounts(picks), [['retainers', 150]]);
    const noTransfer = chargePicks(
      { kind: 'transfer_template', order: { archTreatment: 'both' }, request: { quantity: 2 } },
      { ...TARIFFS, transferTemplateFee: 0 },
    );
    assert.deepEqual(amounts(noTransfer), [['retainers', 150]]);
  });

  it('never prices the initial case or a warranty claim', () => {
    assert.deepEqual(chargePicks({ kind: 'warranty', order: {}, request: {} }, TARIFFS), []);
    assert.deepEqual(chargePicks({ kind: 'initial', order: {}, request: {} }, TARIFFS), []);
  });
});

describe('prefill helpers', () => {
  it('writes the amount the way each language types it', () => {
    assert.equal(chargeAmountInput(360, 'fr'), '360');
    assert.equal(chargeAmountInput(142.5, 'fr'), '142,5');
    assert.equal(chargeAmountInput(142.5, 'en'), '142.5');
    assert.equal(chargeAmountInput(199.998, 'fr'), '199,998');
  });

  it('compares amounts to the millime', () => {
    assert.equal(sameChargeAmount(360, 360.0004), true);
    assert.equal(sameChargeAmount(360, 360.001), false);
    assert.equal(sameChargeAmount(null, 360), false);
  });
});

describe('holdsChargePick', () => {
  // « Prérempli depuis les tarifs… » shows only while the field holds a
  // pick's amount, never under a stored price or a hand-typed one.
  const picks = chargePicks(replacement(), TARIFFS); // 360, 60, 150

  it('is true while the field holds a pick, to the millime', () => {
    assert.equal(holdsChargePick(360, picks), true);
    assert.equal(holdsChargePick(150, picks), true);
    assert.equal(holdsChargePick(360.0004, picks), true);
  });

  it('is false for a stored price or a custom amount that matches no pick', () => {
    // « Modifier le montant » on a request priced 200 HT.
    assert.equal(holdsChargePick(200, picks), false);
    assert.equal(holdsChargePick(360.001, picks), false);
  });

  it('is false with nothing parsed or no pick configured', () => {
    assert.equal(holdsChargePick(null, picks), false);
    assert.equal(holdsChargePick(360, []), false);
  });
});

describe('the amount copy', () => {
  it('names the highest price the field accepts', () => {
    const leaf = supplementalOrdersDomainDict.supplemental.charge.amountInvalid;
    assert.match(leaf.fr, /\{max\}/);
    assert.match(leaf.en, /\{max\}/);
  });
});

describe('pick labels', () => {
  const dict = supplementalOrdersDomainDict.supplemental.charge.pick;
  const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

  it('exist in both languages with the placeholders the picks fill', () => {
    const all = [
      ...chargePicks(replacement(), TARIFFS),
      ...chargePicks({ kind: 'transfer_template', order: { archTreatment: 'both' }, request: { quantity: 2 } }, TARIFFS),
      ...chargePicks({ kind: 'additional_aligners', order: { archTreatment: 'both' }, request: {} }, TARIFFS),
    ];
    for (const p of all) {
      const leaf = dict[p.labelKey.split('.').pop()];
      assert.ok(leaf, `${p.labelKey} is missing`);
      assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr'], p.labelKey);
      const vars = Object.keys(p.vars).sort();
      assert.deepEqual(placeholders(leaf.fr), vars, `${p.labelKey} fr`);
      assert.deepEqual(placeholders(leaf.en), vars, `${p.labelKey} en`);
    }
  });
});
