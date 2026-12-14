// Run: node --test src/lib/packs/pack-estimate.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// The pack once the study is deducted, on the practitioner's pack
// catalogue: the study paid on the order (HT, CBCT included when one is
// attached) comes off the pack price, and what is left is taxed on its own,
// like attachPack prices the quote (owner decision 2026-12-14).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { previewExclusiveSplit } from '../billing/tax-split.ts';
import { caseFeeLines, estimatePackCase, hasCaseFees } from './pack-estimate.ts';

const split = previewExclusiveSplit;

/** The live e2e settings: study 300 HT, CBCT +50 HT, TVA 19 %. */
const settings = (over = {}) => ({
  defaultTreatmentFee: 300,
  cbctSupplementEnabled: true,
  cbctSupplementFee: 50,
  defaultCurrency: 'TND',
  ...over,
});

const estimate = (over = {}) =>
  estimatePackCase({
    packHt: 1690,
    packCurrency: 'TND',
    settings: settings(),
    tvaRate: 19,
    split,
    ...over,
  });

describe('estimatePackCase', () => {
  it('deducts the study from the pack and taxes what is left', () => {
    const e = estimate({ packHt: 2000 });
    assert.equal(e.studyHt, 300);
    assert.deepEqual(e.rest, { code: 'rest', ht: 1700, tva: 323, ttc: 2023 });
    assert.deepEqual(e.pack, { code: 'pack', ht: 2000, tva: 380, ttc: 2380 });
  });

  it('deducts the CBCT supplement too when one is attached', () => {
    const e = estimate({ packHt: 2000 });
    assert.equal(e.withCbct.cbctHt, 50);
    assert.deepEqual(e.withCbct.rest, { code: 'rest', ht: 1650, tva: 313.5, ttc: 1963.5 });
  });

  it('keeps the TTC the API sent for the pack', () => {
    const e = estimate({ packHt: 845, packTtc: 1005.55 });
    assert.deepEqual(e.pack, { code: 'pack', ht: 845, tva: 160.55, ttc: 1005.55 });
    assert.equal(e.rest.ht, 545);
  });

  it('ignores a sent pack TTC below the HT and prices it instead', () => {
    const e = estimate({ packHt: 1000, packTtc: 10 });
    assert.equal(e.pack.ttc, 1190);
  });

  it('works on 3-decimal rates and amounts without float drift', () => {
    const e = estimate({ packHt: 3190, tvaRate: 7.5, settings: settings({ defaultTreatmentFee: 280.5 }) });
    // 3 190 - 280,5 = 2 909,5 -> TVA 218,2125 -> 218,213 (half-up).
    assert.deepEqual(e.rest, { code: 'rest', ht: 2909.5, tva: 218.213, ttc: 3127.713 });
  });

  it('never takes the pack below 0', () => {
    const e = estimate({ packHt: 320 });
    assert.equal(e.studyHt, 300);
    assert.equal(e.rest.ht, 20);
    assert.equal(e.withCbct.cbctHt, 20);
    assert.deepEqual(e.withCbct.rest, { code: 'rest', ht: 0, tva: 0, ttc: 0 });
  });

  it('leaves the CBCT out when the supplement is disabled or not priced', () => {
    assert.equal(estimate({ settings: settings({ cbctSupplementEnabled: false }) }).withCbct, null);
    assert.equal(estimate({ settings: settings({ cbctSupplementFee: 0 }) }).withCbct, null);
    assert.equal(estimate({ settings: settings({ cbctSupplementEnabled: undefined }) }).withCbct, null);
  });

  it('reads string amounts like the API Decimals', () => {
    const e = estimate({ settings: settings({ defaultTreatmentFee: '300.000', cbctSupplementFee: '50.000' }) });
    assert.equal(e.rest.ht, 1390);
    assert.equal(e.withCbct.rest.ht, 1340);
  });

  it('has no estimate for an arch the pack does not offer', () => {
    assert.equal(estimate({ packHt: null }), null);
    assert.equal(estimate({ packHt: undefined }), null);
  });

  it('has no estimate when there is nothing to deduct', () => {
    assert.equal(
      estimate({ settings: settings({ defaultTreatmentFee: 0, cbctSupplementEnabled: false }) }),
      null,
    );
    assert.equal(estimate({ settings: null }), null);
  });

  it('deducts only the CBCT when the study is not priced', () => {
    const e = estimate({ settings: settings({ defaultTreatmentFee: 0 }) });
    assert.equal(e.studyHt, 0);
    assert.equal(e.rest.ht, 1690);
    assert.equal(e.withCbct.rest.ht, 1640);
  });

  it('never mixes currencies', () => {
    assert.equal(estimate({ packCurrency: 'EUR' }), null);
    // Blank currencies read as the merchant default, case-insensitively.
    assert.notEqual(estimate({ packCurrency: 'tnd' }), null);
    assert.notEqual(estimate({ settings: settings({ defaultCurrency: null }) }), null);
  });

  it('gives HT only when no TVA rate is known', () => {
    const e = estimate({ tvaRate: null, packTtc: 2011.1 });
    assert.deepEqual(e.rest, { code: 'rest', ht: 1390, tva: null, ttc: null });
    assert.deepEqual(e.withCbct.rest, { code: 'rest', ht: 1340, tva: null, ttc: null });
  });

  it('reads a 0 % rate as a rate (TTC = HT)', () => {
    const e = estimate({ tvaRate: 0 });
    assert.deepEqual(e.rest, { code: 'rest', ht: 1390, tva: 0, ttc: 1390 });
  });
});

describe('caseFeeLines / hasCaseFees', () => {
  it('prices the study and the CBCT supplement on their own', () => {
    const fees = caseFeeLines(settings(), 19, split);
    assert.deepEqual(fees.study, { code: 'study', ht: 300, tva: 57, ttc: 357 });
    assert.deepEqual(fees.cbct, { code: 'cbct', ht: 50, tva: 9.5, ttc: 59.5 });
    assert.equal(hasCaseFees(fees), true);
  });

  it('drops a fee of 0, negative or unreadable', () => {
    for (const value of [0, -10, 'abc', '', null, undefined]) {
      const fees = caseFeeLines(
        settings({ defaultTreatmentFee: value, cbctSupplementFee: value }),
        19,
        split,
      );
      assert.equal(fees.study, null, String(value));
      assert.equal(fees.cbct, null, String(value));
      assert.equal(hasCaseFees(fees), false);
    }
  });

  it('handles missing settings (still loading)', () => {
    assert.deepEqual(caseFeeLines(undefined, 19, split), { study: null, cbct: null });
  });
});

describe('packEstimate copy', () => {
  it('exists in both app languages', async () => {
    const { commerceDomainDict } = await import('../i18n/dict.commerce-domain.ts');
    const leaves = [];
    const walk = (node, path) => {
      if (node && typeof node === 'object' && 'fr' in node && 'en' in node) {
        leaves.push([path, node]);
        return;
      }
      for (const [key, value] of Object.entries(node)) walk(value, `${path}.${key}`);
    };
    walk(commerceDomainDict.packEstimate, 'packEstimate');
    assert.ok(leaves.length > 20);
    for (const [path, leaf] of leaves) {
      assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr'], path);
      assert.ok(leaf.fr.trim() && leaf.en.trim(), path);
    }
  });

  it('says what the code does: the study is deducted, never added on top', async () => {
    const { commerceDomainDict } = await import('../i18n/dict.commerce-domain.ts');
    const band = commerceDomainDict.packEstimate.overview.band;
    assert.match(band.fr, /déduit du prix du forfait/);
    assert.match(band.en, /deducted from the pack price/);
    assert.doesNotMatch(JSON.stringify(commerceDomainDict.packEstimate), /s’ajoute|on top of the pack/);
  });
});
