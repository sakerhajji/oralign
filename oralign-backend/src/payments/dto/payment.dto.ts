import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PaymentMethod,
  PaymentPurpose,
  PaymentRecordStatus,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { IsCalendarDate } from '../../common/decorators/is-calendar-date.decorator';
import {
  rawBoolean,
  toOptionalTrimmed,
  toQueryList,
} from '../../common/dto/query-transforms';
import { BUSINESS_TIME_ZONE } from '../../common/time/business-day';

export class CreateClicToPaySessionDto {
  @ApiProperty({
    description: 'Order being paid. Amount is resolved server-side.',
  })
  @IsString()
  @MaxLength(64)
  orderId!: string;

  @ApiProperty({ enum: PaymentPurpose })
  @IsEnum(PaymentPurpose)
  purpose!: PaymentPurpose;

  @ApiPropertyOptional({
    description: 'Required when purpose is installment.',
  })
  @ValidateIf(
    (dto: CreateClicToPaySessionDto) =>
      dto.purpose === PaymentPurpose.installment,
  )
  @IsString()
  @MaxLength(64)
  installmentId?: string;

  @ApiPropertyOptional({ enum: ['fr', 'en', 'ar'], default: 'fr' })
  @IsOptional()
  @IsIn(['fr', 'en', 'ar'])
  language?: 'fr' | 'en' | 'ar';

  @ApiPropertyOptional({ enum: ['DESKTOP', 'MOBILE'] })
  @IsOptional()
  @IsIn(['DESKTOP', 'MOBILE'])
  pageView?: 'DESKTOP' | 'MOBILE';

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'Apply the retenue à la source (installment and treatment_fee). Rate and amount are computed server-side, on the amount due (stamp excluded); the card is charged the due + the droit de timbre - the retenue. 400 WITHHOLDING_DISABLED when the company rate is 0; 409 WITHHOLDING_CHOICE_CONFLICT when a live attempt was opened with the other choice; 409 PAYMENT_CHARGE_CHANGED when a live attempt with the same choice charges another amount than a new one would (opened before the stamp, the retenue rate or the due changed); 409 PAYMENT_ATTEMPT_IN_PROGRESS stays for a transfer awaiting confirmation on the installment.',
  })
  @IsOptional()
  @Transform(rawBoolean)
  @IsBoolean()
  applyWithholding?: boolean;
}

export enum PaymentSortBy {
  createdAt = 'createdAt',
  amount = 'amount',
  paidAt = 'paidAt',
  status = 'status',
  /** The date the payment happened: paidAt when paid, else createdAt. */
  eventAt = 'eventAt',
}

export enum PaymentSortOrder {
  asc = 'asc',
  desc = 'desc',
}

/**
 * Upper bounds of the free-text inputs. The trimmed 3-500 rule itself is
 * the service's (validReason), so a short or long reason answers the
 * contract's stable code rather than a generic validation 400.
 */
const REASON_MAX_INPUT = 2000;
const OVERRIDE_NOTE_MAX_INPUT = 2000;

/**
 * `expectedCash` read raw (D4): a JSON number, or the multipart string of
 * one. Absent, null or blank means "no check" (a client built before the
 * field). Anything else that is not a finite number stays as sent, so
 * @IsNumber answers 400 instead of implicit conversion turning it into
 * NaN or 0.
 */
export function toExpectedCash({
  obj,
  key,
}: {
  obj: Record<string, unknown>;
  key: string;
}): unknown {
  const raw = obj[key];
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (trimmed === '') return undefined;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : raw;
}

/** The Swagger text of every `expectedCash` field. */
export const EXPECTED_CASH_DESCRIPTION =
  'The cash the client showed before sending (due + droit de timbre - retenue, 3 decimals): exactly cash.withWithholding or cash.withoutWithholding of the charge it priced. When the cash the server is about to store differs, 409 PAYMENT_CHARGE_CHANGED and nothing is written. Omitted: no check. Multipart: the string of the number.';

/**
 * `expectedCash` on a payment request (D4): optional, a number with at
 * most 3 decimals, never negative. Shared by the installment and the fee
 * routes so the rule is written once.
 */
export class ExpectedCashDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 0,
    example: 413.335,
    description: EXPECTED_CASH_DESCRIPTION,
  })
  @IsOptional()
  @Transform(toExpectedCash)
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 3 })
  @Min(0)
  expectedCash?: number;
}

/**
 * Declare a bank transfer. The doctor sends this AFTER initiating
 * the wire from their bank; the optional `bankReference` is the
 * doctor's note to the admin. `proofFile` rides on multipart and is
 * NOT modelled here — multer attaches it (JPEG / PNG / WebP / PDF,
 * 10 MB, required for a dentist).
 */
export class DeclareBankTransferDto extends ExpectedCashDto {
  @ApiPropertyOptional({ example: 'TRF-2026-05-24-12345' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankReference?: string;

  // Multipart: the field arrives as the string "true" / "false" and is read
  // raw, so "false" stays false (implicit conversion would make it true).
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'Apply the retenue à la source: the transfer is then due + droit de timbre - retenue (the retenue is computed on the due, stamp excluded); without it, due + stamp. Multipart string "true" / "false".',
  })
  @IsOptional()
  @Transform(rawBoolean)
  @IsBoolean()
  applyWithholding?: boolean;

  @ApiPropertyOptional({
    maxLength: OVERRIDE_NOTE_MAX_INPUT,
    description:
      'Admin declaring for the doctor WITHOUT a receipt only: why (trimmed, 3-500 characters, else 400 PROOF_OVERRIDE_NOTE_REQUIRED). Ignored when a receipt is attached. A dentist always attaches the receipt (400 PROOF_REQUIRED).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(OVERRIDE_NOTE_MAX_INPUT)
  overrideNote?: string;
}

/**
 * « Saisir un virement »: an admin records, for the doctor, a transfer he
 * already checked on the bank statement (installment: POST
 * admin/quotations/:qid/installments/:iid/record-bank-transfer, field
 * `proofFile`; treatment fee: POST orders/:id/treatment-fee/record-bank-transfer,
 * field `proof`). Multipart; the receipt rides beside these fields
 * (JPEG / PNG / WebP / PDF, 10 MB) and is NOT modelled here.
 */
export class RecordBankTransferDto extends ExpectedCashDto {
  @ApiPropertyOptional({
    example: 'TRF-2026-11-28-0042',
    description:
      "The bank's reference of the transfer, as on the statement; the practitioner sees it, as on his own declarations. Installment: Payment.transactionId (printed on the facture); fee: the audit row (shown in the order history).",
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  bankReference?: string;

  @ApiPropertyOptional({
    example: '2026-11-28',
    description:
      'The day the transfer was made, YYYY-MM-DD on the Africa/Tunis calendar; today when absent. 400 TRANSFER_DATE_IN_FUTURE after today, 400 TRANSFER_DATE_TOO_EARLY before the order (or, for an installment, its quote) was created. Becomes paidAt (now for today, 12:00 Tunis for an earlier day).',
  })
  @IsOptional()
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsCalendarDate()
  transferDate?: string;

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'The practitioner kept the retenue à la source back: the transfer is due + droit de timbre - retenue (computed server-side on the due, stamp excluded); without it, due + stamp. Multipart string "true" / "false". 400 WITHHOLDING_DISABLED / WITHHOLDING_BELOW_THRESHOLD when the rule refuses it.',
  })
  @IsOptional()
  @Transform(rawBoolean)
  @IsBoolean()
  applyWithholding?: boolean;

  @ApiPropertyOptional({
    maxLength: OVERRIDE_NOTE_MAX_INPUT,
    description:
      'Without a receipt only: why (trimmed, 3-500 characters, else 400 PROOF_OVERRIDE_NOTE_REQUIRED), journaled. Ignored when a receipt is attached.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(OVERRIDE_NOTE_MAX_INPUT)
  overrideNote?: string;
}

/**
 * Admin confirms a bank transfer (transitions awaiting_confirmation
 * → success). The optional `notes` is appended to Payment.notes for
 * the audit trail.
 */
export class ConfirmPaymentDto {
  @ApiPropertyOptional({ description: 'Admin note (audit log)' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({
    maxLength: OVERRIDE_NOTE_MAX_INPUT,
    description:
      'Required to confirm a transfer that has NO receipt: why (trimmed, 3-500 characters, else 400 PROOF_OVERRIDE_NOTE_REQUIRED). Journaled on payment_confirmed.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(OVERRIDE_NOTE_MAX_INPUT)
  overrideNote?: string;
}

/**
 * Admin rejects a manual payment. Reason is REQUIRED so the doctor
 * sees why their declaration was refused: trimmed, 3-500 characters
 * (400 REJECTION_REASON_INVALID otherwise; the service owns the rule so
 * the client gets the stable code, the DTO only bounds the input).
 */
export class RejectPaymentDto {
  @ApiProperty({
    minLength: 3,
    maxLength: 500,
    description:
      'Why the transfer is refused, shown to the doctor as « Motif : … ». Trimmed, 3-500 characters.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(REASON_MAX_INPUT)
  rejectionReason!: string;
}

/**
 * The doctor (or an admin for him) withdraws a transfer still awaiting
 * confirmation (POST payments/:paymentId/withdraw). The optional note is
 * journaled on payment_transfer_withdrawn.
 */
export class WithdrawPaymentDto {
  @ApiPropertyOptional({
    maxLength: 500,
    description: 'Optional note, trimmed, at most 500 characters.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

/** POST admin/payments/:paymentId/review-opened. */
export class TransferReviewOpenedDto {
  @ApiProperty()
  paymentId!: string;

  @ApiProperty({
    type: Date,
    nullable: true,
    description:
      'The FIRST opening by an admin (global; "Reçu envoyé" → "À vérifier"). Null on a transfer processed before anyone opened it.',
  })
  reviewOpenedAt!: Date | null;

  @ApiProperty({ description: 'True when this call stamped reviewOpenedAt.' })
  firstOpen!: boolean;
}

/** The in-person methods an admin records on an installment. */
export const RECORDED_PAYMENT_METHODS = [
  PaymentMethod.cash,
  PaymentMethod.cheque,
] as const;
export type RecordedPaymentMethod = (typeof RECORDED_PAYMENT_METHODS)[number];

/**
 * Admin records a cash or cheque payment directly. Amount is loaded from
 * the installment server-side — the receipt (or cheque number) + notes
 * are optional admin metadata.
 */
export class RecordCashPaymentDto extends ExpectedCashDto {
  @ApiPropertyOptional({
    example: 'CSH-1042',
    description: 'Cash receipt or cheque number.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  receiptNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({
    enum: RECORDED_PAYMENT_METHODS,
    default: PaymentMethod.cash,
  })
  @IsOptional()
  @IsIn(RECORDED_PAYMENT_METHODS)
  method?: RecordedPaymentMethod;

  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description:
      'The practitioner applied the retenue à la source: the cash or cheque received is due + droit de timbre - retenue (the retenue is computed on the due, stamp excluded); without it, due + stamp.',
  })
  @IsOptional()
  @Transform(rawBoolean)
  @IsBoolean()
  applyWithholding?: boolean;
}

/**
 * Filter for the payment history + pending-confirmations queue.
 *
 * Two roles consume this:
 *   • admin/super_admin → every column is honoured (system-wide view)
 *   • dentist           → server scopes to caller's own orders before
 *                         applying filters (doctorId is silently
 *                         overwritten with the JWT user id)
 *
 * Designed to scale to hundreds of thousands of rows: every filter is
 * server-side, sorting is server-side, and the (orderId, status),
 * (status, createdAt) and (status, paidAt) indexes cover the common
 * access paths. Search is ILIKE; for very large scale, swap to a tsvector.
 */
export class PaymentFilterDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    enum: PaymentRecordStatus,
    description: 'Single-status filter — legacy field, prefer `statuses[]`.',
  })
  @IsOptional()
  @IsEnum(PaymentRecordStatus)
  status?: PaymentRecordStatus;

  @ApiPropertyOptional({
    enum: PaymentRecordStatus,
    isArray: true,
    description:
      'Filter by one or more PaymentRecordStatus values. Accepts a comma-separated string or repeated query params.',
  })
  @IsOptional()
  @Transform(({ value }) => toQueryList(value))
  @IsArray()
  @ArrayMaxSize(10)
  @IsEnum(PaymentRecordStatus, { each: true })
  statuses?: PaymentRecordStatus[];

  @ApiPropertyOptional({
    enum: PaymentMethod,
    description: 'Single-method filter — legacy field, prefer `methods[]`.',
  })
  @IsOptional()
  @IsEnum(PaymentMethod)
  paymentMethod?: PaymentMethod;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    isArray: true,
    description:
      'Filter by one or more PaymentMethod values. Accepts a comma-separated string or repeated query params.',
  })
  @IsOptional()
  @Transform(({ value }) => toQueryList(value))
  @IsArray()
  @ArrayMaxSize(5)
  @IsEnum(PaymentMethod, { each: true })
  methods?: PaymentMethod[];

  @ApiPropertyOptional({
    enum: PaymentPurpose,
    description:
      'installment: the quote installments. treatment_fee: the card attempts of treatment fees, which GET /orders/admin/treatment-fees already lists from the orders themselves.',
  })
  @IsOptional()
  @IsEnum(PaymentPurpose)
  purpose?: PaymentPurpose;

  @ApiPropertyOptional({
    maxLength: 120,
    description:
      'Free-text search, case-insensitive: order code, doctor name, patient name, transaction id (gateway id, bank reference, cash receipt), receipt number (FAC-…), ClicToPay reference (ORA-…), and the exact amount when the term is one ("1500", "1500,5", "1 500,000", "1 500,000 TND"). Trimmed; blank means no search.',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({
    description:
      'Filter by owning doctor (admin only — dentists are scoped to themselves).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  doctorId?: string;

  @ApiPropertyOptional({
    description: 'Filter by patient on the parent order.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  patientId?: string;

  @ApiPropertyOptional({
    example: '2026-11-01',
    description:
      'First day, included (YYYY-MM-DD, Africa/Tunis days), of the date the payment happened: when it was received, or when it was made if it never was (an attempt, a transfer awaiting confirmation).',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsCalendarDate()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-11-06',
    description:
      'Last day, included (YYYY-MM-DD, Africa/Tunis days). Before `from`: 400 INVALID_DATE_RANGE.',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsCalendarDate()
  to?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 99,
    example: 2,
    description:
      'Installment payments whose installment is at least this rank on its quote (1 = the first installment). With `installmentMax`, a range; both included.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  installmentMin?: number;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 99,
    example: 2,
    description:
      'Installment payments whose installment is at most this rank on its quote. Below `installmentMin`: 400 INVALID_INSTALLMENT_RANGE.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99)
  installmentMax?: number;

  @ApiPropertyOptional({
    deprecated: true,
    description:
      'Deprecated, use `from`. ISO date — payments created ON or AFTER this date (UTC day).',
    example: '2025-01-01',
  })
  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @ApiPropertyOptional({
    deprecated: true,
    description:
      'Deprecated, use `to`. ISO date — payments created ON or BEFORE this date (UTC day).',
    example: '2025-12-31',
  })
  @IsOptional()
  @IsDateString()
  createdTo?: string;

  @ApiPropertyOptional({
    enum: PaymentSortBy,
    default: PaymentSortBy.createdAt,
    description:
      'eventAt: the date the payment happened, when it was received or else when it was made (the date `from` / `to` filter on). paidAt: the payments not received come last. Every sort ends on the id.',
  })
  @IsOptional()
  @IsEnum(PaymentSortBy)
  sortBy?: PaymentSortBy;

  @ApiPropertyOptional({
    enum: PaymentSortOrder,
    default: PaymentSortOrder.desc,
  })
  @IsOptional()
  @IsEnum(PaymentSortOrder)
  sortOrder?: PaymentSortOrder;
}

/**
 * Takings query (GET /payments/summary). No date at all means today; one
 * bound leaves the period open on the other side.
 */
export class PaymentSummaryQueryDto {
  @ApiPropertyOptional({
    example: '2026-11-01',
    description:
      'First day, included (YYYY-MM-DD, Africa/Tunis days). Neither `from` nor `to`: today.',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsCalendarDate()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-11-06',
    description:
      'Last day, included (YYYY-MM-DD, Africa/Tunis days). Before `from`: 400 INVALID_DATE_RANGE.',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsCalendarDate()
  to?: string;

  @ApiPropertyOptional({
    description:
      'Admin only: the takings of one dentist. Ignored for a dentist, who always gets their own.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  doctorId?: string;
}

/** GET /payments/practitioners: the dentists a payments filter can pick. */
export class PaymentPractitionersQueryDto {
  @ApiProperty({
    enum: PaymentPurpose,
    description:
      'installment: dentists with at least one installment payment; treatment_fee: dentists with at least one treatment fee on record. Archived orders do not count.',
  })
  @IsEnum(PaymentPurpose)
  purpose!: PaymentPurpose;
}

export class PaymentPractitionerDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty({
    description: 'Tells two dentists of the same name apart.',
  })
  email!: string;
}

export class PaymentPractitionersDto {
  @ApiProperty({ type: PaymentPractitionerDto, isArray: true })
  data!: PaymentPractitionerDto[];
}

export class PaymentBucketDto {
  @ApiProperty({
    example: '1250.500',
    description:
      'Cash received in TND, always written with 3 decimals: stamps included, retenues kept back by the practitioner excluded.',
  })
  amount!: string;

  @ApiProperty({
    example: '1263.130',
    description:
      'Brut in TND, 3 decimals: the total TTC of the factures of these payments, i.e. amount + withholding (spec §4 brut / retenue / net).',
  })
  gross!: string;

  @ApiProperty({
    example: '12.630',
    description:
      'Retenue à la source kept back by the practitioner on these payments, in TND with 3 decimals; "0.000" when none.',
  })
  withholding!: string;

  @ApiProperty({ example: 3, description: 'Number of payments summed.' })
  count!: number;
}

export class PaymentMethodBucketsDto {
  @ApiProperty({ type: PaymentBucketDto })
  cash!: PaymentBucketDto;

  @ApiProperty({ type: PaymentBucketDto })
  card!: PaymentBucketDto;

  @ApiProperty({ type: PaymentBucketDto })
  bank_transfer!: PaymentBucketDto;

  @ApiProperty({ type: PaymentBucketDto })
  cheque!: PaymentBucketDto;
}

export class PaymentPurposeSummaryDto extends PaymentBucketDto {
  @ApiProperty({ type: PaymentMethodBucketsDto })
  methods!: PaymentMethodBucketsDto;
}

export class PaymentPurposeSummariesDto {
  @ApiProperty({
    type: PaymentPurposeSummaryDto,
    description: 'Quote installments.',
  })
  installment!: PaymentPurposeSummaryDto;

  @ApiProperty({
    type: PaymentPurposeSummaryDto,
    description: 'Treatment fees, read from the orders.',
  })
  treatment_fee!: PaymentPurposeSummaryDto;
}

/** Money received (successful payments) over a period, per kind and per method. */
export class PaymentsSummaryDto {
  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-11-06',
    description: 'First day of the resolved period; null when open.',
  })
  from!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-11-06',
    description: 'Last day of the resolved period; null when open.',
  })
  to!: string | null;

  @ApiProperty({ enum: [BUSINESS_TIME_ZONE] })
  timeZone!: typeof BUSINESS_TIME_ZONE;

  @ApiProperty({ enum: ['TND'] })
  currency!: 'TND';

  @ApiProperty({
    type: PaymentBucketDto,
    description: 'Both kinds, every method.',
  })
  total!: PaymentBucketDto;

  @ApiProperty({
    type: PaymentMethodBucketsDto,
    description: 'Both kinds, per method.',
  })
  methods!: PaymentMethodBucketsDto;

  @ApiProperty({ type: PaymentPurposeSummariesDto })
  purposes!: PaymentPurposeSummariesDto;
}

// ─── Dev-only mock helper bodies ────────────────────────────────

export class MockForceInstallmentAvailableDto {
  @ApiProperty()
  @IsString()
  installmentId!: string;
}

export class MockSimulateCallbackDto {
  @ApiProperty()
  @IsString()
  paymentId!: string;

  @ApiProperty({ enum: ['success', 'failed', 'cancelled'] })
  @IsIn(['success', 'failed', 'cancelled'])
  status!: 'success' | 'failed' | 'cancelled';
}
