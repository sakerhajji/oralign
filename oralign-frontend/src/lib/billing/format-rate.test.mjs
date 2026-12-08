// Run: node --test src/lib/billing/format-rate.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// A TVA rate is stored with up to 3 decimals (owner decision 2026-12-03),
// so every TVA label prints up to 3 of them, and none for a whole rate.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatPercent, formatRate } from './format-rate.ts';

const NBSP = String.fromCharCode(0xa0);

describe('formatRate', () => {
  it('prints up to 3 decimals, in the reader language', () => {
    assert.equal(formatRate(12.555, 'fr'), '12,555');
    assert.equal(formatRate(12.555, 'en'), '12.555');
    assert.equal(formatRate('12.555', 'fr'), '12,555');
  });

  it('prints a whole rate without decimals', () => {
    assert.equal(formatRate(19, 'fr'), '19');
    assert.equal(formatRate('19.000', 'en'), '19');
  });

  it('prints a half rate as typed', () => {
    assert.equal(formatRate(7.5, 'fr'), '7,5');
    assert.equal(formatRate(7.5, 'en'), '7.5');
  });

  it('reads a missing or unreadable rate as 0', () => {
    assert.equal(formatRate(null, 'fr'), '0');
    assert.equal(formatRate(undefined, 'en'), '0');
    assert.equal(formatRate('abc', 'fr'), '0');
  });
});

describe('formatPercent', () => {
  // The rules history and the save confirmation print a rate outside t():
  // the space before « % » must already be a no-break one.
  it('joins the rate and its sign with a no-break space', () => {
    assert.equal(formatPercent(19, 'fr'), `19${NBSP}%`);
    assert.equal(formatPercent(7.5, 'fr'), `7,5${NBSP}%`);
    assert.equal(formatPercent(7.5, 'en'), `7.5${NBSP}%`);
    assert.equal(formatPercent('12.555', 'en'), `12.555${NBSP}%`);
  });

  it('never leaves a breakable « 19 % »', () => {
    for (const rate of [0, 1, 7, 19, 99.99]) {
      for (const lang of ['fr', 'en']) {
        assert.doesNotMatch(formatPercent(rate, lang), /\d %/);
        assert.ok(formatPercent(rate, lang).endsWith(`${NBSP}%`));
      }
    }
  });
});
