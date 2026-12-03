'use client';

import { useId, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ReceiptPicker, type PreparedReceipt } from '@/components/payments/receipt-picker';
import { receiptErrorOf } from '@/lib/hooks/use-payments';
import { useT } from '@/lib/i18n/lang-context';
import { newIdempotencyKey } from '@/lib/payments/idempotency';
import {
  BANK_REFERENCE_MAX,
  hasRecordTransferProblem,
  OVERRIDE_NOTE_MAX,
  recordTransferMessageKey,
  recordTransferPayload,
  recordTransferProblems,
  type RecordTransferProblems,
} from '@/lib/payments/record-transfer';
import type { ReceiptErrorView } from '@/lib/payments/receipt-errors';
import { cn } from '@/lib/utils';
import { businessDayOf, businessToday, formatCalendarDay } from '@/lib/utils/business-day';

/** 48 px under a finger, compact with a mouse. */
const FIELD = 'h-11 sm:h-9 pointer-coarse:h-12';

/** The server's refusals of the date, told under the date field. */
const DATE_KINDS: ReadonlySet<string> = new Set(['date_future', 'date_too_early']);

/** Refusals about the file itself, told under the receipt with its retry. */
const RECEIPT_KINDS: ReadonlySet<string> = new Set([
  'empty',
  'type',
  'heic_unsupported',
  'too_large',
  'network',
  'timeout',
  'throttled',
]);

export interface RecordTransferFieldsProps {
  /** What is paid: picks the bank reference's hint (where the doctor sees it). */
  subject: 'installment' | 'fee';
  receipt: PreparedReceipt | null;
  onReceiptChange: (receipt: PreparedReceipt | null) => void;
  bankReference: string;
  onBankReferenceChange: (value: string) => void;
  transferDate: string;
  onTransferDateChange: (value: string) => void;
  overrideNote: string;
  onOverrideNoteChange: (value: string) => void;
  /** Today's business day (Africa/Tunis): the latest day the date input offers. */
  today: string;
  /** The first day the date input offers (order / quote creation, Tunis); null: unbounded. */
  earliest: string | null;
  problems: RecordTransferProblems;
  /** Show the problems (after a first submit attempt). */
  showProblems: boolean;
  disabled?: boolean;
  /** The record is being sent. */
  uploading?: boolean;
  progress?: number | null;
  /** The server's refusal of the last attempt (receiptErrorOf). */
  serverError?: ReceiptErrorView | null;
  /** "Try again", offered with a retryable refusal of the receipt upload. */
  onRetry?: () => void;
}

/**
 * The fields of « Saisir un virement » (pack installment and treatment
 * fee alike): the receipt (ReceiptPicker: camera, file, compression,
 * preview, progress, its refusals with a retry), the bank reference (its
 * hint says where the practitioner sees it, per `subject`), the transfer
 * date (today by default, never after today in Tunis nor before
 * `earliest`, the order's or quote's creation day), and the
 * override note, asked only while no receipt is attached. Each field is
 * labelled, described (aria-describedby) and marked invalid with its own
 * message; a refusal that concerns none of them is announced below
 * (role="alert"). Rules: lib/payments/record-transfer.ts.
 */
export function RecordTransferFields({
  subject,
  receipt,
  onReceiptChange,
  bankReference,
  onBankReferenceChange,
  transferDate,
  onTransferDateChange,
  overrideNote,
  onOverrideNoteChange,
  today,
  earliest,
  problems,
  showProblems,
  disabled = false,
  uploading = false,
  progress = null,
  serverError = null,
  onRetry,
}: RecordTransferFieldsProps) {
  const { t, lang } = useT();
  const baseId = useId();
  const ids = {
    reference: `${baseId}-reference`,
    referenceHint: `${baseId}-reference-hint`,
    referenceError: `${baseId}-reference-error`,
    date: `${baseId}-date`,
    dateHint: `${baseId}-date-hint`,
    dateError: `${baseId}-date-error`,
    note: `${baseId}-note`,
    noteHint: `${baseId}-note-hint`,
    noteError: `${baseId}-note-error`,
  };
  const locked = disabled || uploading;

  // Where the server's refusal is told: under its field, under the
  // receipt (with the retry), or on its own.
  const serverKind = serverError?.kind ?? null;
  const receiptError =
    serverError && RECEIPT_KINDS.has(serverError.kind) && receipt ? serverError : null;
  const dateMessage =
    serverKind && DATE_KINDS.has(serverKind)
      ? t(`transfers.errors.${serverKind}`)
      : showProblems && problems.date === 'date_too_early' && earliest
        ? t('transfers.record.problems.date_too_early', {
            date: formatCalendarDay(earliest, lang, 'full'),
          })
        : showProblems && problems.date
          ? t(`transfers.record.problems.${problems.date}`)
          : null;
  const noteMessage =
    !receipt && serverKind === 'override_note_required'
      ? t('transfers.errors.override_note_required')
      : showProblems && problems.note
        ? t(`transfers.record.problems.${problems.note}`)
        : null;
  const referenceMessage =
    showProblems && problems.reference
      ? t(`transfers.record.problems.${problems.reference}`)
      : null;
  const generalError =
    serverError &&
    !receiptError &&
    !(serverKind && DATE_KINDS.has(serverKind)) &&
    !(serverKind === 'override_note_required' && !receipt)
      ? t(recordTransferMessageKey(serverError))
      : null;

  const describedBy = (...list: Array<string | false | null>) =>
    list.filter(Boolean).join(' ') || undefined;

  return (
    <div className="grid min-w-0 gap-5 sm:gap-4">
      <ReceiptPicker
        value={receipt}
        onChange={onReceiptChange}
        disabled={disabled}
        uploading={uploading}
        progress={progress}
        error={receiptError}
        onRetry={onRetry}
        title={t('transfers.record.receiptTitle')}
        hint={t('transfers.record.receiptHint')}
      />

      {/* Without a receipt, the note justifies the exception (staff-only). */}
      {!receipt ? (
        <div className="grid gap-1.5">
          <Label htmlFor={ids.note}>{t('transfers.record.noteLabel')}</Label>
          <Textarea
            id={ids.note}
            rows={3}
            // 16 px on a phone: iOS zooms into a smaller field.
            className="min-h-24 text-base md:text-sm"
            value={overrideNote}
            maxLength={OVERRIDE_NOTE_MAX}
            onChange={(event) => onOverrideNoteChange(event.target.value)}
            disabled={locked}
            aria-invalid={noteMessage ? true : undefined}
            aria-describedby={describedBy(ids.noteHint, noteMessage && ids.noteError)}
          />
          <p id={ids.noteHint} className="text-xs leading-normal text-muted-foreground">
            {t('transfers.record.noteHint')}
          </p>
          {noteMessage ? <FieldError id={ids.noteError}>{noteMessage}</FieldError> : null}
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2 sm:gap-4">
        <div className="grid content-start gap-1.5">
          <Label htmlFor={ids.date}>{t('transfers.record.dateLabel')}</Label>
          <Input
            id={ids.date}
            type="date"
            required
            min={earliest ?? undefined}
            max={today}
            value={transferDate}
            onChange={(event) => onTransferDateChange(event.target.value)}
            disabled={locked}
            className={cn(FIELD, 'tabular-nums')}
            aria-invalid={dateMessage ? true : undefined}
            aria-describedby={describedBy(ids.dateHint, dateMessage && ids.dateError)}
          />
          <p id={ids.dateHint} className="text-xs leading-normal text-muted-foreground">
            {t('transfers.record.dateHint')}
          </p>
          {dateMessage ? <FieldError id={ids.dateError}>{dateMessage}</FieldError> : null}
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor={ids.reference} className="gap-1">
            {t('transfers.record.referenceLabel')}
            <span className="font-normal text-muted-foreground">
              ({t('transfers.record.referenceOptional')})
            </span>
          </Label>
          <Input
            id={ids.reference}
            value={bankReference}
            maxLength={BANK_REFERENCE_MAX}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => onBankReferenceChange(event.target.value)}
            disabled={locked}
            className={FIELD}
            aria-invalid={referenceMessage ? true : undefined}
            aria-describedby={describedBy(
              ids.referenceHint,
              referenceMessage && ids.referenceError,
            )}
          />
          <p id={ids.referenceHint} className="text-xs leading-normal text-muted-foreground">
            {t(`transfers.record.referenceHint.${subject}`)}
          </p>
          {referenceMessage ? (
            <FieldError id={ids.referenceError}>{referenceMessage}</FieldError>
          ) : null}
        </div>
      </div>

      {generalError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{generalError}</span>
        </div>
      ) : null}
    </div>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="text-xs font-medium text-red-700 dark:text-red-400">
      {children}
    </p>
  );
}

/** What a record request carries, ready for the mutation. */
export interface RecordTransferRequest {
  proofFile: File | null;
  transferDate?: string;
  bankReference?: string;
  overrideNote?: string;
  idempotencyKey: string;
  onUploadProgress: (fraction: number) => void;
}

/**
 * The state of one « Saisir un virement » dialog: the draft, its problems,
 * the upload progress, the server's last refusal and the Idempotency-Key
 * of the intent (kept across the retries of the same draft, renewed when
 * the draft changes or the server refuses the key). `fields` spreads into
 * RecordTransferFields; `begin()` answers the request, or null while a
 * problem stands (then shown).
 *
 * `subject`: an installment or the treatment fee. `notBefore`: when the
 * money could first be owed (the quote's createdAt for an installment, the
 * order's for the fee): no transfer date before its Tunis day, as the
 * server refuses (400 TRANSFER_DATE_TOO_EARLY).
 */
export function useRecordTransferDraft({
  subject,
  notBefore = null,
}: {
  subject: RecordTransferFieldsProps['subject'];
  notBefore?: string | null;
}) {
  const [today] = useState(() => businessToday());
  const earliest = earliestDayOf(notBefore);
  const [receipt, setReceipt] = useState<PreparedReceipt | null>(null);
  const [bankReference, setBankReference] = useState('');
  const [transferDate, setTransferDate] = useState(today);
  const [overrideNote, setOverrideNote] = useState('');
  const [showProblems, setShowProblems] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [serverError, setServerError] = useState<ReceiptErrorView | null>(null);
  const keyRef = useRef<string | null>(null);

  const draft = { hasReceipt: !!receipt, transferDate, overrideNote, bankReference };
  const problems = recordTransferProblems(draft, today, earliest);

  /** Another draft is another intent: a new key, the old refusal gone. */
  const edited =
    <V,>(set: (value: V) => void) =>
    (value: V) => {
      set(value);
      keyRef.current = null;
      setServerError(null);
    };

  const begin = (): RecordTransferRequest | null => {
    setShowProblems(true);
    if (hasRecordTransferProblem(problems)) return null;
    keyRef.current ??= newIdempotencyKey();
    setServerError(null);
    setProgress(null);
    return {
      proofFile: receipt?.file ?? null,
      ...recordTransferPayload(draft),
      idempotencyKey: keyRef.current,
      onUploadProgress: setProgress,
    };
  };

  const fail = (error: unknown) => {
    const view = receiptErrorOf(error);
    if (view.newKey) keyRef.current = null;
    setServerError(view);
  };

  const succeed = () => {
    keyRef.current = null;
  };

  const settle = () => setProgress(null);

  return {
    begin,
    fail,
    succeed,
    settle,
    fields: {
      subject,
      receipt,
      onReceiptChange: edited(setReceipt),
      bankReference,
      onBankReferenceChange: edited(setBankReference),
      transferDate,
      onTransferDateChange: edited(setTransferDate),
      overrideNote,
      onOverrideNoteChange: edited(setOverrideNote),
      today,
      earliest,
      problems,
      showProblems,
      progress,
      serverError,
    } satisfies Partial<RecordTransferFieldsProps>,
  };
}

/** The Tunis day of an ISO instant; null when absent or unreadable. */
function earliestDayOf(iso: string | null): string | null {
  if (!iso) return null;
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? null : businessDayOf(at);
}
