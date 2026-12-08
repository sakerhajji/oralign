// Run: node --test src/lib/payments/fee-dialog-copy.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// The fee pay dialog also pays the supplemental requests (child orders):
// their method descriptions never speak of « honoraires » / the fee, and
// the note after a refused transfer addresses whoever reads it.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { commerceDomainDict } from '../i18n/dict.commerce-domain.ts';
import { transfersDomainDict } from '../i18n/dict.transfers-domain.ts';
import { feeMethodCopy, refusedPreviousKey } from './fee-dialog-copy.ts';

const DICT = { ...commerceDomainDict, ...transfersDomainDict };
const leafOf = (key) => key.split('.').reduce((node, part) => node?.[part], DICT);
const METHODS = ['bank_transfer', 'record_transfer', 'card', 'cash', 'cheque'];

const bothLanguages = (key) => {
  const leaf = leafOf(key);
  assert.ok(leaf, `${key} is missing`);
  assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr'], key);
  assert.ok(leaf.fr.trim() && leaf.en.trim(), key);
  return leaf;
};

describe('feeMethodCopy', () => {
  it('keeps the treatment-fee copy on an initial case', () => {
    assert.deepEqual(feeMethodCopy('card', false), {
      label: 'feeUi.methods.card.label',
      description: 'feeUi.methods.card.description',
    });
    assert.deepEqual(feeMethodCopy('record_transfer', false), {
      label: 'transfers.record.method.label',
      description: 'transfers.record.method.description',
    });
  });

  it('words every method of a child without the fee', () => {
    for (const key of METHODS) {
      const copy = feeMethodCopy(key, true);
      bothLanguages(copy.label);
      const description = bothLanguages(copy.description);
      assert.doesNotMatch(description.fr, /honoraires/i, `${key} fr`);
      assert.doesNotMatch(description.en, /\bfee\b/i, `${key} en`);
    }
  });

  it('switches the descriptions that name the fee, and only those', () => {
    for (const key of ['card', 'cash', 'cheque', 'record_transfer']) {
      assert.match(feeMethodCopy(key, true).description, /\.descriptionSupplemental$/);
    }
    // The bank transfer's description names no subject: one for both.
    assert.equal(
      feeMethodCopy('bank_transfer', true).description,
      feeMethodCopy('bank_transfer', false).description,
    );
    // The labels never change.
    for (const key of METHODS) {
      assert.equal(feeMethodCopy(key, true).label, feeMethodCopy(key, false).label);
    }
  });

  it('points at copy that exists for an initial case too', () => {
    for (const key of METHODS) bothLanguages(feeMethodCopy(key, false).description);
  });
});

describe('refusedPreviousKey', () => {
  it('addresses the practitioner, or the admin recording the payment', () => {
    assert.equal(refusedPreviousKey(false), 'transfers.refused.previous');
    assert.equal(refusedPreviousKey(true), 'transfers.refused.previousAdmin');
    const doctor = bothLanguages(refusedPreviousKey(false));
    const admin = bothLanguages(refusedPreviousKey(true));
    assert.match(doctor.fr, /^Votre/);
    assert.doesNotMatch(admin.fr, /Votre|votre/);
    assert.doesNotMatch(admin.en, /\byour\b/i);
    assert.match(admin.fr, /praticien/);
  });
});
