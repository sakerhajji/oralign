// Run: node --test src/lib/billing/format-rate.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// A TVA rate is stored with up to 3 decimals (owner decision 2026-12-03),
// so every TVA label prints up to 3 of them, and none for a whole rate.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatRate } from './format-rate.ts';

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
