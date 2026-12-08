// Run: node --test src/lib/i18n/typography.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// « 19 % » must never wrap between the number and its sign: `t()` swaps
// the ordinary space for a no-break space (U+00A0).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { keepPercentWithNumber } from './typography.ts';

const NBSP = String.fromCharCode(0xa0);
const NNBSP = String.fromCharCode(0x202f);

describe('keepPercentWithNumber', () => {
  it('glues the rate to its sign in the settings example', () => {
    const out = keepPercentWithNumber(
      `(ex. 1${NNBSP}000,000 HT → 1${NNBSP}190,000 TTC à 19 %), puis`,
    );
    assert.equal(out, `(ex. 1${NNBSP}000,000 HT → 1${NNBSP}190,000 TTC à 19${NBSP}%), puis`);
    assert.ok(!/\d %/.test(out));
  });

  it('covers decimal rates in FR and EN forms', () => {
    assert.equal(keepPercentWithNumber('TVA (7,5 %)'), `TVA (7,5${NBSP}%)`);
    assert.equal(keepPercentWithNumber('12,555 %'), `12,555${NBSP}%`);
    assert.equal(keepPercentWithNumber('VAT (12.5 %)'), `VAT (12.5${NBSP}%)`);
  });

  it('fixes every occurrence in one string', () => {
    assert.equal(
      keepPercentWithNumber('TVA 19 % et retenue 1 %'),
      `TVA 19${NBSP}% et retenue 1${NBSP}%`,
    );
  });

  it('leaves strings without « n % » unchanged', () => {
    assert.equal(keepPercentWithNumber('50%'), '50%');
    assert.equal(keepPercentWithNumber('1 000,000 HT'), '1 000,000 HT');
    assert.equal(keepPercentWithNumber('Remise en %'), 'Remise en %');
    assert.equal(keepPercentWithNumber(''), '');
    assert.equal(keepPercentWithNumber('orderDetail.fee.title'), 'orderDetail.fee.title');
  });

  it('is idempotent', () => {
    const once = keepPercentWithNumber('Retenue à la source (1 %)');
    assert.equal(keepPercentWithNumber(once), once);
    assert.equal(once, `Retenue à la source (1${NBSP}%)`);
  });
});
