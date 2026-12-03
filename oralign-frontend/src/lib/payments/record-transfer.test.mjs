// Run: node --test src/lib/payments/record-transfer.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// « Saisir un virement »: the admin records a transfer already seen on the
// statement. The dialog mirrors the server's rules (date never after
// today in Tunis, a receipt or a 3-500 note) and explains its refusals
// through the receipt-errors mapping, in the admin's words.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  hasRecordTransferProblem,
  isRecordableDay,
  recordTransferMessageKey,
  recordTransferPayload,
  recordTransferProblems,
} from './record-transfer.ts';
import { receiptUploadError } from './receipt-errors.ts';

const TODAY = '2026-12-02';
const draft = (over = {}) => ({
  hasReceipt: true,
  transferDate: TODAY,
  overrideNote: '',
  bankReference: '',
  ...over,
});

describe('isRecordableDay', () => {
  it('accepts an existing calendar day only', () => {
    assert.equal(isRecordableDay('2026-11-28'), true);
    assert.equal(isRecordableDay('2028-02-29'), true);
    for (const value of ['2026-02-30', '2026-13-01', '28/11/2026', '2026-11-2', '']) {
      assert.equal(isRecordableDay(value), false, value);
    }
  });
});

describe('recordTransferProblems', () => {
  it('today or an earlier day with a receipt is fine', () => {
    for (const transferDate of [TODAY, '2026-11-28', '2025-01-31']) {
      const problems = recordTransferProblems(draft({ transferDate }), TODAY);
      assert.deepEqual(problems, { date: null, note: null, reference: null }, transferDate);
      assert.equal(hasRecordTransferProblem(problems), false);
    }
  });

  it('never after today (the Tunis day the caller passes)', () => {
    assert.equal(recordTransferProblems(draft({ transferDate: '2026-12-03' }), TODAY).date, 'date_future');
    // 00:30 in Tunis on the 3rd: the caller's today is already the 3rd.
    assert.equal(recordTransferProblems(draft({ transferDate: '2026-12-03' }), '2026-12-03').date, null);
  });

  it('never before the order (or its quote) existed, when the caller knows that day', () => {
    const EARLIEST = '2026-11-20';
    const at = (transferDate) => recordTransferProblems(draft({ transferDate }), TODAY, EARLIEST).date;
    assert.equal(at('2026-11-19'), 'date_too_early');
    // A slipped year.
    assert.equal(at('2025-11-28'), 'date_too_early');
    assert.equal(at(EARLIEST), null);
    assert.equal(at('2026-11-28'), null);
    // The future still wins; no bound when the day is unknown.
    assert.equal(at('2026-12-03'), 'date_future');
    assert.equal(recordTransferProblems(draft({ transferDate: '2020-01-01' }), TODAY, null).date, null);
  });

  it('a cleared or malformed date is named', () => {
    assert.equal(recordTransferProblems(draft({ transferDate: '' }), TODAY).date, 'date_missing');
    assert.equal(recordTransferProblems(draft({ transferDate: '2026-02-30' }), TODAY).date, 'date_invalid');
  });

  it('without a receipt, a 3-500 character note (trimmed) is required', () => {
    const noReceipt = (overrideNote) =>
      recordTransferProblems(draft({ hasReceipt: false, overrideNote }), TODAY).note;
    assert.equal(noReceipt(''), 'note_required');
    assert.equal(noReceipt('  ab  '), 'note_required');
    assert.equal(noReceipt('abc'), null);
    assert.equal(noReceipt('x'.repeat(501)), 'note_too_long');
    // With a receipt, no note is asked for.
    assert.equal(recordTransferProblems(draft({ overrideNote: '' }), TODAY).note, null);
  });

  it('a bank reference over 120 characters is refused', () => {
    assert.equal(
      recordTransferProblems(draft({ bankReference: 'R'.repeat(121) }), TODAY).reference,
      'reference_too_long',
    );
    assert.equal(recordTransferProblems(draft({ bankReference: 'R'.repeat(120) }), TODAY).reference, null);
  });
});

describe('recordTransferPayload', () => {
  it('trims, leaves the empty fields out, and drops the note when a receipt is attached', () => {
    assert.deepEqual(
      recordTransferPayload(draft({ bankReference: '  TRF-1 ', overrideNote: 'seen' })),
      { transferDate: TODAY, bankReference: 'TRF-1' },
    );
    assert.deepEqual(
      recordTransferPayload(draft({ hasReceipt: false, transferDate: '', overrideNote: ' Relevé vu ' })),
      { overrideNote: 'Relevé vu' },
    );
  });
});

describe('recordTransferMessageKey (through receipt-errors)', () => {
  const keyOf = (errorCode, status = 400, kind = 'validation') =>
    recordTransferMessageKey(receiptUploadError({ errorCode, status, kind }));

  it('explains the record-only refusals', () => {
    assert.equal(keyOf('TRANSFER_DATE_IN_FUTURE'), 'transfers.errors.date_future');
    assert.equal(keyOf('TRANSFER_DATE_TOO_EARLY'), 'transfers.errors.date_too_early');
    assert.equal(keyOf('PROOF_OVERRIDE_NOTE_REQUIRED'), 'transfers.errors.override_note_required');
  });

  it('speaks to the admin on a live card attempt and on a payment made meanwhile', () => {
    assert.equal(keyOf('PAYMENT_ATTEMPT_IN_PROGRESS', 409, 'conflict'), 'transfers.inFlight.admin.card');
    for (const code of ['INSTALLMENT_ALREADY_PAID', 'TRANSFER_ALREADY_PROCESSED']) {
      assert.equal(keyOf(code, 409, 'conflict'), 'transfers.record.errors.alreadyPaid', code);
    }
  });

  it('keeps the receipt copy for a file refused, and the network copy for a dropped link', () => {
    assert.equal(keyOf('RECEIPT_TYPE'), 'transfers.errors.type');
    assert.equal(keyOf('RECEIPT_TOO_LARGE'), 'transfers.errors.too_large');
    assert.equal(keyOf(null, null, 'network'), 'transfers.errors.network');
    assert.equal(keyOf(null, 500, 'server'), 'transfers.record.errors.server');
  });

  it('the refusals that mean the plan moved ask for a refetch', () => {
    for (const code of ['INSTALLMENT_ALREADY_PAID', 'PAYMENT_ATTEMPT_IN_PROGRESS']) {
      assert.equal(receiptUploadError({ errorCode: code, status: 409, kind: 'conflict' }).refetch, true);
    }
    assert.equal(
      receiptUploadError({ errorCode: 'TRANSFER_DATE_IN_FUTURE', status: 400, kind: 'validation' }).retryable,
      false,
    );
  });
});

describe('record copy', () => {
  it('the date refusals and the reference hints exist in both app languages', async () => {
    const { transfersDomainDict } = await import('../i18n/dict.transfers-domain.ts');
    const transfers = transfersDomainDict.transfers;
    for (const entry of [
      transfers.errors.date_too_early,
      transfers.record.problems.date_too_early,
      transfers.record.referenceHint.installment,
      transfers.record.referenceHint.fee,
    ]) {
      assert.deepEqual(Object.keys(entry).sort(), ['en', 'fr']);
      assert.ok(entry.fr.trim() && entry.en.trim());
    }
    assert.match(transfers.record.problems.date_too_early.fr, /\{date\}/);
    // The practitioner sees the reference: the hint never says "staff only".
    for (const hint of [transfers.record.referenceHint.installment, transfers.record.referenceHint.fee]) {
      assert.doesNotMatch(hint.fr, /seule l’équipe/);
      assert.doesNotMatch(hint.en, /only the Oralign team/);
    }
    assert.match(transfers.record.referenceHint.installment.fr, /facture/);
  });
});
