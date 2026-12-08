import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { OrderType, PaymentMethod, PaymentRecordStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
} from 'class-validator';
import { IsCalendarDate } from '../../common/decorators/is-calendar-date.decorator';
import {
  toOptionalTrimmed,
  toQueryList,
} from '../../common/dto/query-transforms';
import {
  TRANSFER_STATES,
  type TransferState,
} from '../../payments/services/transfer-state';
import {
  EXPECTED_CASH_DESCRIPTION,
  RecordBankTransferDto,
  toExpectedCash,
} from '../../payments/dto/payment.dto';
import type {
  ChargeLineCode,
  OrderChargeKind,
} from '../../payments/services/order-charge';
import type { FeeAmountSource } from '../services/treatment-fee-transfer';
import { PayTreatmentFeeDto, SortOrder } from './order.dto';

export enum TreatmentFeeSortBy {
  paidAt = 'paidAt',
  amount = 'amount',
}

/**
 * Query of the treatment-fee history (GET /orders/admin/treatment-fees):
 * one row per order whose fee has a payment on record.
 */
export class TreatmentFeeFilterDto {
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
    maxLength: 120,
    description:
      'Order code, dentist or patient name, receipt number (TF-…), or the exact amount ("1500", "1500,5", "1 500,000", "1 500,000 TND"). Case-insensitive; trimmed, blank means no search.',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({
    example: '2026-11-01',
    description:
      'First day the fee was paid, included (YYYY-MM-DD, Africa/Tunis days). A period leaves out the fees not paid yet.',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsCalendarDate()
  from?: string;

  @ApiPropertyOptional({
    example: '2026-11-06',
    description:
      'Last day the fee was paid, included (YYYY-MM-DD, Africa/Tunis days). Before `from`: 400 INVALID_DATE_RANGE.',
  })
  @Transform(({ value }) => toOptionalTrimmed(value))
  @IsOptional()
  @IsCalendarDate()
  to?: string;

  @ApiPropertyOptional({
    description:
      'Admin only: one dentist. Ignored for a dentist, who always gets their own orders.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  doctorId?: string;

  @ApiPropertyOptional({
    enum: PaymentMethod,
    isArray: true,
    description:
      'One or more payment methods, comma-separated or as repeated query params.',
  })
  @IsOptional()
  @Transform(({ value }) => toQueryList(value))
  @IsArray()
  @ArrayMaxSize(5)
  @IsEnum(PaymentMethod, { each: true })
  methods?: PaymentMethod[];

  @ApiPropertyOptional({
    enum: PaymentRecordStatus,
    isArray: true,
    description:
      'One or more statuses, comma-separated or as repeated query params. A fee is awaiting_confirmation (a declared transfer), rejected (a transfer the admin refused, with its reason) or success.',
  })
  @IsOptional()
  @Transform(({ value }) => toQueryList(value))
  @IsArray()
  @ArrayMaxSize(10)
  @IsEnum(PaymentRecordStatus, { each: true })
  statuses?: PaymentRecordStatus[];

  @ApiPropertyOptional({
    enum: TreatmentFeeSortBy,
    default: TreatmentFeeSortBy.paidAt,
    description:
      'paidAt, newest first: the fees awaiting confirmation (not paid yet) come on top, they need an action. Oldest first puts them last.',
  })
  @IsOptional()
  @IsEnum(TreatmentFeeSortBy)
  sortBy?: TreatmentFeeSortBy;

  @ApiPropertyOptional({ enum: SortOrder, default: SortOrder.desc })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder;
}

/**
 * Query of the confirmation queue (GET /orders/admin/treatment-fees/pending):
 * a page of the fee transfers awaiting an admin, nothing else. Same page
 * rules as the history; any other param is a 400.
 */
export class TreatmentFeeQueueQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TreatmentFeeDoctorDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty()
  email!: string;
}

export class TreatmentFeePatientDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  fullName!: string;
}

export class TreatmentFeeRowDto {
  @ApiProperty()
  orderId!: string;

  @ApiProperty()
  orderCode!: string;

  @ApiProperty({
    enum: OrderType,
    description:
      'initial: the treatment fee; any other kind: the charge of a supplemental request.',
  })
  orderType!: OrderType;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "A supplemental request: its parent case's code.",
  })
  parentOrderCode!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 19,
    description:
      'TVA rate (%) of the snapshot the fee was priced with; null on a legacy fee (priced TTC).',
  })
  tvaRate!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 300,
    description:
      'HT of the fee (or charge) line in the snapshot; null on a legacy fee.',
  })
  ht!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 50,
    description:
      'HT of the CBCT line in the snapshot; null without a CBCT or on a legacy fee.',
  })
  cbctHt!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 347.5,
    description:
      'Cash collected: the fee due + the droit de timbre, net of any retenue à la source.',
  })
  amount!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 1 })
  withholdingRate!: number | null;

  @ApiProperty({
    example: 3.5,
    description:
      'Retenue à la source kept back (0 when none), computed on the fee due (stamp excluded).',
  })
  withholdingAmount!: number;

  @ApiProperty({
    example: 1,
    description:
      'Droit de timbre charged on top with the payment (0 on fees paid before 2026-11-20). Fee due = amount + withholdingAmount - stampAmount.',
  })
  stampAmount!: number;

  @ApiProperty({ enum: PaymentMethod, nullable: true })
  method!: PaymentMethod | null;

  @ApiProperty({ enum: PaymentRecordStatus, nullable: true })
  status!: PaymentRecordStatus | null;

  @ApiProperty({ type: Date, nullable: true })
  paidAt!: Date | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Stored path of the receipt, for the owning dentist and admins (the only callers of these lists). Never a URL: the file is read through GET orders/:id/treatment-fee/proof.',
  })
  proofPath!: string | null;

  @ApiProperty({ description: 'A receipt is attached to the declaration.' })
  hasProof!: boolean;

  @ApiProperty({
    enum: TRANSFER_STATES,
    description:
      'Derived transfer state (transfer-state.ts): awaiting_receipt, receipt_sent, to_verify (an admin opened the receipt), paid, refused.',
  })
  state!: TransferState;

  @ApiProperty({
    type: Date,
    nullable: true,
    description:
      "When the transfer was declared (the declaration's identity: subject treatment_fee:<orderId>:<epoch ms>).",
  })
  declaredAt!: Date | null;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'The FIRST time an admin opened the receipt.',
  })
  reviewOpenedAt!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  rejectedAt!: Date | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "The admin's reason, when the transfer was refused.",
  })
  rejectionReason!: string | null;

  @ApiProperty({ type: Date, nullable: true })
  submittedAt!: Date | null;

  @ApiProperty()
  updatedAt!: Date;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'TF-000042',
    description:
      'Receipt number, allocated when the paid receipt is first rendered.',
  })
  invoiceNumber!: string | null;

  @ApiProperty({ type: TreatmentFeeDoctorDto, nullable: true })
  doctor!: TreatmentFeeDoctorDto | null;

  @ApiProperty({ type: TreatmentFeePatientDto, nullable: true })
  patient!: TreatmentFeePatientDto | null;
}

export class TreatmentFeePageDto {
  @ApiProperty({ type: TreatmentFeeRowDto, isArray: true })
  data!: TreatmentFeeRowDto[];

  @ApiProperty({ example: 42 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 25 })
  limit!: number;

  @ApiProperty({ example: 2, description: '0 when there is no row.' })
  totalPages!: number;
}

/** Upper bound of a free-text input; the trimmed 3-500 rule is the service's. */
const NOTE_MAX_INPUT = 2000;

/**
 * POST orders/:id/treatment-fee/pay. `bank_transfer` is for an admin
 * declaring for the doctor WITHOUT a receipt, with `overrideNote`; a
 * dentist declares through the receipt upload (400 PROOF_REQUIRED here).
 */
export class PayTreatmentFeeRequestDto extends PayTreatmentFeeDto {
  @ApiPropertyOptional({
    maxLength: NOTE_MAX_INPUT,
    description:
      'Admin, bank_transfer without a receipt: why (trimmed, 3-500 characters, else 400 PROOF_OVERRIDE_NOTE_REQUIRED).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX_INPUT)
  overrideNote?: string;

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

/** Where the amounts of an admin record come from (C5). */
export const FEE_AMOUNT_SOURCES: readonly FeeAmountSource[] = [
  'live',
  'refused_declaration',
];

/**
 * POST orders/:id/treatment-fee/record-bank-transfer (multipart). The
 * installment record fields plus where the amounts come from.
 */
export class TreatmentFeeRecordDto extends RecordBankTransferDto {
  @ApiPropertyOptional({
    enum: FEE_AMOUNT_SOURCES,
    default: 'live',
    description:
      'live (default): the charge as the settings stand, or the declaration awaiting the admin as it was declared. refused_declaration: the figures of the refused declaration (409 TRANSFER_ALREADY_PROCESSED when the fee no longer stands refused). expectedCash, when sent, is checked against the cash about to be stored: the declared cash on a kept declaration (awaiting, or refused_declaration), the live cash otherwise (409 PAYMENT_CHARGE_CHANGED).',
  })
  @IsOptional()
  @IsIn(FEE_AMOUNT_SOURCES)
  amountSource?: FeeAmountSource;
}

/** POST orders/:id/treatment-fee/confirm. */
export class ConfirmTreatmentFeeDto {
  @ApiPropertyOptional({
    maxLength: NOTE_MAX_INPUT,
    description:
      'Required to confirm a declaration that has NO receipt (trimmed, 3-500 characters, else 400 PROOF_OVERRIDE_NOTE_REQUIRED). Journaled.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(NOTE_MAX_INPUT)
  overrideNote?: string;

  @ApiPropertyOptional({
    example: '2026-11-27T09:30:00.000Z',
    description:
      'Optional: the declaredAt of the declaration the admin reviewed. A receipt replaced since is a 409 TRANSFER_ALREADY_PROCESSED, never confirmed unseen.',
  })
  @IsOptional()
  @IsDateString()
  declaredAt?: string;
}

/** POST orders/:id/treatment-fee/reject. */
export class RejectTreatmentFeeDto {
  @ApiProperty({
    minLength: 3,
    maxLength: 500,
    description:
      'Why the transfer is refused, shown to the doctor as « Motif : … ». Trimmed, 3-500 characters (400 REJECTION_REASON_INVALID).',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(NOTE_MAX_INPUT)
  rejectionReason!: string;

  @ApiPropertyOptional({
    example: '2026-11-27T09:30:00.000Z',
    description:
      'Optional: the declaredAt of the declaration the admin reviewed (409 TRANSFER_ALREADY_PROCESSED when replaced since).',
  })
  @IsOptional()
  @IsDateString()
  declaredAt?: string;
}

/** POST orders/:id/treatment-fee/review-opened. */
export class TreatmentFeeReviewOpenedDto {
  @ApiProperty()
  orderId!: string;

  @ApiProperty({
    example: 'treatment_fee:2b1c…:1764235800000',
    description: 'notification-subject.ts key of the declaration.',
  })
  subjectKey!: string;

  @ApiProperty({
    type: Date,
    nullable: true,
    description:
      'The FIRST opening by an admin. Null on a declaration processed before anyone opened it.',
  })
  reviewOpenedAt!: Date | null;

  @ApiProperty({ description: 'True when this call stamped reviewOpenedAt.' })
  firstOpen!: boolean;
}

/**
 * The treatment-fee transfer fields every order response carries next to
 * OrderResponseDto (order.mapper.ts). `treatmentFeeProofPath` stays on
 * OrderResponseDto, for the owning dentist and admins only.
 */
export class OrderTreatmentFeeTransferDto {
  @ApiProperty({
    description:
      'A receipt is attached to the fee declaration. Read it through GET orders/:id/treatment-fee/proof (owner and admins).',
  })
  treatmentFeeHasProof!: boolean;

  @ApiProperty({ type: Date, nullable: true })
  treatmentFeeDeclaredAt!: Date | null;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'The FIRST time an admin opened the receipt.',
  })
  treatmentFeeReviewOpenedAt!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  treatmentFeeRejectedAt!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  treatmentFeeRejectionReason!: string | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    description:
      'Retenue threshold in force when the fee was charged (snapshot; null = before the threshold existed).',
  })
  treatmentFeeWithholdingThreshold!: number | null;
}

// ── GET orders/:id/treatment-fee/due (C2) ────────────────────────────

/** Where an order's charge stands on the fee rails (C2). */
export const ORDER_CHARGE_VIEW_STATUSES = [
  'none',
  'waived',
  'paid',
  'awaiting',
  'quoted',
  'needs_amount',
  'refused',
  'payable',
] as const;
export type OrderChargeViewStatus = (typeof ORDER_CHARGE_VIEW_STATUSES)[number];

/** One taxed component of the charge. */
export class OrderChargeLineDto {
  @ApiProperty({ enum: ['treatment_fee', 'cbct', 'supplemental'] })
  code!: ChargeLineCode;

  @ApiProperty({ example: 300 })
  ht!: number;

  @ApiProperty({ example: 57 })
  tva!: number;

  @ApiProperty({ example: 357 })
  ttc!: number;
}

/** The two cash figures of a live charge (payable / refused). */
export class OrderChargeCashDto {
  @ApiProperty({ example: 417.5, description: 'due + droit de timbre.' })
  withoutWithholding!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 413.335,
    description:
      'due + droit de timbre - retenue; null when the retenue is not allowed.',
  })
  withWithholding!: number | null;

  @ApiProperty({ example: 1, description: 'The company retenue rate (%).' })
  withholdingRate!: number;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 4.165,
    description: 'The retenue on the due; null when not allowed.',
  })
  withholdingAmount!: number | null;

  @ApiProperty({
    description:
      'The retenue may apply: switched on, rate above 0, due at or above the threshold.',
  })
  withholdingAllowed!: boolean;

  @ApiProperty({ type: Number, nullable: true, example: 1000 })
  withholdingThreshold!: number | null;
}

/** The stored settlement or declaration (paid / awaiting). */
export class OrderChargeStoredDto {
  @ApiProperty({ example: 413.335, description: 'The cash stored.' })
  cash!: number;

  @ApiProperty({ example: 4.165 })
  withholding!: number;

  @ApiProperty({ example: 1 })
  stamp!: number;

  @ApiProperty({
    example: 416.5,
    description: 'cash + retenue - stamp: the charge settled.',
  })
  settled!: number;

  @ApiProperty()
  applyWithholding!: boolean;

  @ApiProperty({ enum: PaymentMethod, nullable: true })
  method!: PaymentMethod | null;

  @ApiProperty({ type: Date, nullable: true })
  paidAt!: Date | null;

  @ApiProperty({ type: Date, nullable: true })
  declaredAt!: Date | null;
}

/** The refused declaration (refused only). */
export class OrderChargeDeclaredDto {
  @ApiProperty({ example: 413.335 })
  cash!: number;

  @ApiProperty({ example: 1 })
  stamp!: number;

  @ApiProperty({ example: 4.165 })
  withholding!: number;

  @ApiProperty({ example: 416.5 })
  settled!: number;

  @ApiProperty({
    enum: ['ht', 'ttc'],
    description: "'ht' when it was priced with a TVA snapshot, else 'ttc'.",
  })
  basis!: 'ht' | 'ttc';

  @ApiProperty({ type: Date, nullable: true })
  declaredAt!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  rejectionReason!: string | null;
}

/**
 * GET orders/:id/treatment-fee/due: what the order owes on the fee rails
 * (C2). The single source of « what to pay »: the client sends back as
 * `expectedCash` exactly cash.withWithholding (retenue ticked) or
 * cash.withoutWithholding, or stored.cash on a kept path.
 */
export class OrderChargeViewDto {
  @ApiProperty()
  orderId!: string;

  @ApiProperty({ enum: OrderType })
  orderType!: OrderType;

  @ApiProperty({ enum: ['treatment_fee', 'supplemental_charge'] })
  kind!: OrderChargeKind;

  @ApiProperty({
    enum: ORDER_CHARGE_VIEW_STATUSES,
    description:
      'First match: waived, paid, awaiting, none, quoted, needs_amount, refused, payable.',
  })
  status!: OrderChargeViewStatus;

  @ApiProperty({
    enum: ['ht', 'ttc'],
    nullable: true,
    description:
      "'ht': lines priced HT + TVA; 'ttc': a legacy or gift amount, no split; null when nothing is priced.",
  })
  basis!: 'ht' | 'ttc' | null;

  @ApiProperty({ example: 'TND' })
  currency!: string;

  @ApiProperty({ type: Number, nullable: true, example: 19 })
  tvaRate!: number | null;

  @ApiProperty({ type: OrderChargeLineDto, isArray: true })
  lines!: OrderChargeLineDto[];

  @ApiProperty({ type: Number, nullable: true, example: 350 })
  ht!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 66.5 })
  tva!: number | null;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 416.5,
    description:
      'payable / refused: the live due; paid / awaiting: the stored settled amount; waived: the TTC waived.',
  })
  due!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: 1 })
  stamp!: number | null;

  @ApiProperty({ type: OrderChargeCashDto, nullable: true })
  cash!: OrderChargeCashDto | null;

  @ApiProperty({ type: OrderChargeStoredDto, nullable: true })
  stored!: OrderChargeStoredDto | null;

  @ApiProperty({ type: OrderChargeDeclaredDto, nullable: true })
  declared!: OrderChargeDeclaredDto | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "A supplemental request: the admin's note on its price.",
  })
  chargeNote!: string | null;
}
