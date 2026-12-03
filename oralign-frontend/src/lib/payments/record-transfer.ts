/**
 * The rules of « Saisir un virement »: an admin records a bank transfer the
 * doctor already made (seen on the statement), on a pack installment or on
 * the treatment fee (POST …/record-bank-transfer). The server pays it at
 * once; these rules only spare the admin a round trip and mirror the
 * server's:
 *
 *   - the transfer date is a 'YYYY-MM-DD' day of the Africa/Tunis calendar,
 *     today by default, never after today (400 TRANSFER_DATE_IN_FUTURE)
 *     and never before the order (fee) or its quote (installment) was
 *     created (400 TRANSFER_DATE_TOO_EARLY);
 *   - a receipt, or else an override note of 3-500 characters once trimmed
 *     (400 PROOF_OVERRIDE_NOTE_REQUIRED);
 *   - an optional bank reference of at most 120 characters.
 *
 * Pure (no React, no runtime import): the caller passes today's business
 * day (businessToday() in lib/utils/business-day.ts) and the earliest one
 * (businessDayOf() of the creation instant). Tested by
 * record-transfer.test.mjs.
 */

export const OVERRIDE_NOTE_MIN = 3;
export const OVERRIDE_NOTE_MAX = 500;
export const BANK_REFERENCE_MAX = 120;

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A strict 'YYYY-MM-DD' that exists on the calendar (no 2026-02-30). */
export function isRecordableDay(value: string): boolean {
  const match = DAY_PATTERN.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

export interface RecordTransferDraft {
  hasReceipt: boolean;
  /** The date input's value ('YYYY-MM-DD', '' when cleared). */
  transferDate: string;
  overrideNote: string;
  bankReference: string;
}

export type RecordTransferDateProblem =
  | 'date_missing'
  | 'date_invalid'
  | 'date_future'
  | 'date_too_early';
export type RecordTransferNoteProblem = 'note_required' | 'note_too_long';
export type RecordTransferReferenceProblem = 'reference_too_long';

export interface RecordTransferProblems {
  date: RecordTransferDateProblem | null;
  /** Only without a receipt: the note justifies the exception. */
  note: RecordTransferNoteProblem | null;
  reference: RecordTransferReferenceProblem | null;
}

/**
 * What stands in the way of the record, field by field (null: nothing).
 * `earliest`: the first day the transfer may carry (the order's, or the
 * quote's, creation day in Tunis), null when unknown (the server checks).
 */
export function recordTransferProblems(
  draft: RecordTransferDraft,
  today: string,
  earliest: string | null = null,
): RecordTransferProblems {
  const day = draft.transferDate.trim();
  const date: RecordTransferDateProblem | null =
    day === ''
      ? 'date_missing'
      : !isRecordableDay(day)
        ? 'date_invalid'
        : day > today
          ? 'date_future'
          : earliest && day < earliest
            ? 'date_too_early'
            : null;
  const note = draft.overrideNote.trim();
  const noteProblem: RecordTransferNoteProblem | null = draft.hasReceipt
    ? null
    : note.length < OVERRIDE_NOTE_MIN
      ? 'note_required'
      : note.length > OVERRIDE_NOTE_MAX
        ? 'note_too_long'
        : null;
  const reference: RecordTransferReferenceProblem | null =
    draft.bankReference.trim().length > BANK_REFERENCE_MAX ? 'reference_too_long' : null;
  return { date, note: noteProblem, reference };
}

export function hasRecordTransferProblem(problems: RecordTransferProblems): boolean {
  return problems.date !== null || problems.note !== null || problems.reference !== null;
}

/**
 * The fields sent: trimmed, empty ones left out (the server then applies
 * its defaults), the note only when no receipt is attached (with one, the
 * server ignores it and the history should not carry it).
 */
export function recordTransferPayload(draft: RecordTransferDraft): {
  transferDate?: string;
  bankReference?: string;
  overrideNote?: string;
} {
  const transferDate = draft.transferDate.trim();
  const bankReference = draft.bankReference.trim();
  const overrideNote = draft.overrideNote.trim();
  return {
    ...(transferDate ? { transferDate } : {}),
    ...(bankReference ? { bankReference } : {}),
    ...(!draft.hasReceipt && overrideNote ? { overrideNote } : {}),
  };
}

/** The receipt-errors view of a refused record, as far as the dialog needs it. */
export interface RecordTransferErrorInput {
  kind: string;
  messageKey: string;
}

/**
 * The dictionary key explaining a refused record to the ADMIN: the
 * receipt-errors copy speaks to the doctor where they differ. A live card
 * attempt (409 PAYMENT_ATTEMPT_IN_PROGRESS: a declared transfer is
 * superseded, never a blocker here) and an installment or fee paid
 * meanwhile get the admin's words; anything else keeps its own.
 */
export function recordTransferMessageKey(view: RecordTransferErrorInput): string {
  switch (view.kind) {
    case 'in_flight':
      return 'transfers.inFlight.admin.card';
    case 'already_processed':
    case 'not_withdrawable':
      return 'transfers.record.errors.alreadyPaid';
    case 'server':
      return 'transfers.record.errors.server';
    default:
      return view.messageKey;
  }
}
