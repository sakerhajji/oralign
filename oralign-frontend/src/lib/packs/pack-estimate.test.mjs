// Run: node --test src/lib/packs/pack-estimate.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// « Total estimé » of a case on the practitioner's pack catalogue: the
// pack (HT) plus the study paid on the order (HT), each taxed on its own
// and summed like the server; the CBCT supplement as an option. The study
// is NOT deducted from the pack: attachPack prices the quote from the pack
// price alone, so the estimate adds it on top.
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
  it('adds the study on top of the pack, each taxed on its own', () => {
    const e = estimate();
    assert.deepEqual(
      e.lines.map((l) => [l.code, l.ht, l.tva, l.ttc]),
      [
        ['pack', 1690, 321.1, 2011.1],
        ['study', 300, 57, 357],
      ],
    );
    assert.deepEqual(e.total, { ht: 1990, tva: 378.1, ttc: 2368.1 });
  });

  it('gives the CBCT supplement and the total with it', () => {
    const e = estimate();
    assert.deepEqual(e.withCbct.line, { code: 'cbct', ht: 50, tva: 9.5, ttc: 59.5 });
    assert.deepEqual(e.withCbct.total, { ht: 2040, tva: 387.6, ttc: 2427.6 });
  });

  it('sums the line TTCs, never the TVA of the sum (half-up per line)', () => {
    // 0,350 + 0,350 at 19 %: 0,417 + 0,417 = 0,834 (the sum taxed once is 0,833).
    const e = estimate({ packHt: 0.35, settings: settings({ defaultTreatmentFee: 0.35 }) });
    assert.equal(e.total.ttc, 0.834);
    assert.equal(e.total.tva, 0.134);
  });

  it('keeps the TTC the API sent for the pack', () => {
    const e = estimate({ packHt: 845, packTtc: 1005.55 });
    assert.deepEqual(e.lines[0], { code: 'pack', ht: 845, tva: 160.55, ttc: 1005.55 });
    assert.equal(e.total.ttc, 1362.55);
  });

  it('ignores a sent pack TTC below the HT and prices it instead', () => {
    const e = estimate({ packHt: 1000, packTtc: 10 });
    assert.equal(e.lines[0].ttc, 1190);
  });

  it('works on 3-decimal rates and amounts without float drift', () => {
    const e = estimate({ packHt: 3190, tvaRate: 7.5, settings: settings({ defaultTreatmentFee: 280.5 }) });
    // 3 190 → 239,250 TVA; 280,5 → 21,0375 → 21,038 (half-up).
    assert.deepEqual(e.total, { ht: 3470.5, tva: 260.288, ttc: 3730.788 });
  });

  it('leaves the CBCT out when the supplement is disabled or not priced', () => {
    assert.equal(estimate({ settings: settings({ cbctSupplementEnabled: false }) }).withCbct, null);
    assert.equal(estimate({ settings: settings({ cbctSupplementFee: 0 }) }).withCbct, null);
    assert.equal(estimate({ settings: settings({ cbctSupplementEnabled: undefined }) }).withCbct, null);
  });

  it('reads string amounts like the API Decimals', () => {
    const e = estimate({ settings: settings({ defaultTreatmentFee: '300.000', cbctSupplementFee: '50.000' }) });
    assert.equal(e.total.ht, 1990);
    assert.equal(e.withCbct.total.ht, 2040);
  });

  it('has no estimate for an arch the pack does not offer', () => {
    assert.equal(estimate({ packHt: null }), null);
    assert.equal(estimate({ packHt: undefined }), null);
  });

  it('has no estimate when nothing comes on top of the pack', () => {
    assert.equal(
      estimate({ settings: settings({ defaultTreatmentFee: 0, cbctSupplementEnabled: false }) }),
      null,
    );
    assert.equal(estimate({ settings: null }), null);
  });

  it('keeps the pack alone when only the CBCT supplement is priced', () => {
    const e = estimate({ settings: settings({ defaultTreatmentFee: 0 }) });
    assert.deepEqual(e.lines.map((l) => l.code), ['pack']);
    assert.equal(e.total.ttc, 2011.1);
    assert.equal(e.withCbct.total.ttc, 2070.6);
  });

  it('never sums across currencies', () => {
    assert.equal(estimate({ packCurrency: 'EUR' }), null);
    // Blank currencies read as the merchant default, case-insensitively.
    assert.notEqual(estimate({ packCurrency: 'tnd' }), null);
    assert.notEqual(estimate({ settings: settings({ defaultCurrency: null }) }), null);
  });

  it('gives HT only when no TVA rate is known', () => {
    const e = estimate({ tvaRate: null, packTtc: 2011.1 });
    assert.deepEqual(e.total, { ht: 1990, tva: null, ttc: null });
    assert.deepEqual(e.withCbct.total, { ht: 2040, tva: null, ttc: null });
  });

  it('reads a 0 % rate as a rate (TTC = HT)', () => {
    const e = estimate({ tvaRate: 0 });
    assert.deepEqual(e.total, { ht: 1990, tva: 0, ttc: 1990 });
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
  it('exists in both app languages and never claims the study is deducted', async () => {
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
      assert.doesNotMatch(leaf.fr, /déduit/i, path);
      assert.doesNotMatch(leaf.en, /deduct/i, path);
    }
    // The band says what the code does: paid on the order, on top of the pack.
    const band = commerceDomainDict.packEstimate.overview.band;
    assert.match(band.fr, /s’ajoute au prix du forfait/);
    assert.match(band.en, /on top of the pack price/);
  });
});
