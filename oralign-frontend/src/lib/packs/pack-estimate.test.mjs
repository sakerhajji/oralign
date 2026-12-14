// Run: node --test src/lib/packs/pack-estimate.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// The study of a case on the practitioner's pack catalogue: its fee and
// the CBCT supplement from the live settings, and the band saying both are
// deducted from the pack price (owner decision 2026-12-14).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { previewExclusiveSplit } from '../billing/tax-split.ts';
import { caseFeeLines } from './pack-estimate.ts';

const split = previewExclusiveSplit;

/** The live e2e settings: study 300 HT, CBCT +50 HT. */
const settings = (over = {}) => ({
  defaultTreatmentFee: 300,
  cbctSupplementEnabled: true,
  cbctSupplementFee: 50,
  ...over,
});

describe('caseFeeLines', () => {
  it('prices the study and the CBCT supplement on their own', () => {
    const fees = caseFeeLines(settings(), 19, split);
    assert.deepEqual(fees.study, { code: 'study', ht: 300, tva: 57, ttc: 357 });
    assert.deepEqual(fees.cbct, { code: 'cbct', ht: 50, tva: 9.5, ttc: 59.5 });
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
    }
  });

  it('leaves the CBCT out when the supplement is not enabled', () => {
    assert.equal(caseFeeLines(settings({ cbctSupplementEnabled: false }), 19, split).cbct, null);
    assert.equal(caseFeeLines(settings({ cbctSupplementEnabled: undefined }), 19, split).cbct, null);
  });

  it('reads string amounts like the API Decimals', () => {
    const fees = caseFeeLines(
      settings({ defaultTreatmentFee: '300.000', cbctSupplementFee: '50.000' }),
      19,
      split,
    );
    assert.equal(fees.study.ht, 300);
    assert.equal(fees.cbct.ht, 50);
  });

  it('works on 3-decimal rates and amounts without float drift', () => {
    const fees = caseFeeLines(settings({ defaultTreatmentFee: 280.5 }), 7.5, split);
    // 280,5 × 7,5 % = 21,0375 -> 21,038 (half-up).
    assert.deepEqual(fees.study, { code: 'study', ht: 280.5, tva: 21.038, ttc: 301.538 });
  });

  it('gives HT only when no TVA rate is known, and reads 0 % as a rate', () => {
    assert.deepEqual(caseFeeLines(settings(), null, split).study, {
      code: 'study',
      ht: 300,
      tva: null,
      ttc: null,
    });
    assert.deepEqual(caseFeeLines(settings(), 0, split).study, {
      code: 'study',
      ht: 300,
      tva: 0,
      ttc: 300,
    });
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
    assert.ok(leaves.length > 15);
    for (const [path, leaf] of leaves) {
      assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr'], path);
      assert.ok(leaf.fr.trim() && leaf.en.trim(), path);
    }
  });

  it('says what the code does: the study is deducted, never added on top', async () => {
    const { commerceDomainDict } = await import('../i18n/dict.commerce-domain.ts');
    const { band } = commerceDomainDict.packEstimate.overview;
    assert.equal(band.fr, 'Le coût de l’étude est intégralement déduit du prix du forfait.');
    assert.match(band.en, /deducted in full from the pack price/);
    assert.doesNotMatch(JSON.stringify(commerceDomainDict.packEstimate), /s’ajoute|on top of the pack/);
  });

  it('frees the study once the case is validated, not launched (owner copy)', async () => {
    const { commerceDomainDict } = await import('../i18n/dict.commerce-domain.ts');
    const { bandEmphasis } = commerceDomainDict.packEstimate.overview;
    assert.equal(bandEmphasis.fr, 'Il ne vous coûte rien dès lors que le cas est validé.');
    assert.doesNotMatch(bandEmphasis.fr, /lancé/);
    assert.match(bandEmphasis.en, /approved/);
  });
});
