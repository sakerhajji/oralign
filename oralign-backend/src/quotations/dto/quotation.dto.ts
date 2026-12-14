import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  ArchType,
  DevisLanguage,
  PaymentMode,
  PaymentRecordStatus,
  QuotationStatus,
} from '@prisma/client';
import {
  TRANSFER_STATES,
  type TransferState,
} from '../../payments/services/transfer-state';

// ─── Create ────────────────────────────────────────────────────────────────

/**
 * Create a quotation for an order.
 *
 * All fee fields are optional on create (admin often opens the form,
 * picks the language, then iterates). The service falls back to 0 for
 * any missing fee and to the default TVA rate / currency from
 * CompanyBillingSettings.
 *
 * Every fee is TTC (TVA included). `tvaRate` only says how the total
 * splits into HT and TVA; it never adds anything on top, and 0 means
 * "the company rate".
 */
export class CreateQuotationDto {
  @ApiPropertyOptional({ enum: DevisLanguage, default: DevisLanguage.fr })
  @IsOptional()
  @IsEnum(DevisLanguage)
  language?: DevisLanguage;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  treatmentFees?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  fabricationFees?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  deliveryFees?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  discountAmount?: number;

  // The remise as a percentage of the gross (fees, TTC). When a number is
  // sent the server derives discountAmount from it and keeps the
  // percentage; null switches back to a remise typed as an amount.
  @ApiPropertyOptional({
    minimum: 0,
    maximum: 100,
    nullable: true,
    description:
      'Remise en % du brut TTC. Envoye => discountAmount est calcule par le serveur. null => remise en montant.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  discountPercent?: number | null;

  @ApiPropertyOptional({ minimum: 0, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @Min(0)
  @Max(100)
  tvaRate?: number;

  @ApiPropertyOptional({
    description: 'ISO 4217 currency code',
    default: 'TND',
  })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Admin-only block of text rendered above totals',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminMessage?: string;
}

// ─── Update ────────────────────────────────────────────────────────────────

// All fields optional — admin can save partial progress while iterating.
// Accepted at draft, sent and approved; on a pack quote a new total
// rebalances the unpaid installments (QuotationService.update).
export class UpdateQuotationDto extends PartialType(CreateQuotationDto) {}

// ─── Reject ────────────────────────────────────────────────────────────────

export class RejectQuotationDto {
  @ApiPropertyOptional({
    description: 'Optional rejection reason shown to admin / planner',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  rejectionReason?: string;
}

// ─── Admin filter (GET /admin/quotations) ─────────────────────────────────

export class QuotationFilterDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({ enum: QuotationStatus })
  @IsOptional()
  @IsEnum(QuotationStatus)
  status?: QuotationStatus;

  @ApiPropertyOptional({ enum: DevisLanguage })
  @IsOptional()
  @IsEnum(DevisLanguage)
  language?: DevisLanguage;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  doctorId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  orderCode?: string;

  @ApiPropertyOptional({
    description: 'ISO date — quotes created ON or AFTER this date',
  })
  @IsOptional()
  @IsDateString()
  createdFrom?: string;

  @ApiPropertyOptional({
    description: 'ISO date — quotes created ON or BEFORE this date',
  })
  @IsOptional()
  @IsDateString()
  createdTo?: string;
}

// ─── Response ─────────────────────────────────────────────────────────────

export class QuotationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() orderId!: string;
  @ApiPropertyOptional() quotationNumber?: string | null;
  @ApiProperty({ enum: DevisLanguage }) language!: DevisLanguage;
  @ApiProperty({ enum: QuotationStatus }) status!: QuotationStatus;

  @ApiProperty() treatmentFees!: number;
  @ApiProperty() fabricationFees!: number;
  @ApiProperty() deliveryFees!: number;
  @ApiProperty() discountAmount!: number;
  @ApiPropertyOptional({
    nullable: true,
    description: 'Remise typed as a percentage, null when typed as an amount.',
  })
  discountPercent?: number | null;

  @ApiProperty() subTotalHt!: number;
  @ApiProperty() tvaRate!: number;
  @ApiProperty() tvaAmount!: number;
  @ApiProperty() totalTtc!: number;
  @ApiProperty() currency!: string;

  @ApiPropertyOptional() notes?: string | null;
  @ApiPropertyOptional() adminMessage?: string | null;

  @ApiPropertyOptional({ type: Object }) companySnapshot?: Record<
    string,
    unknown
  > | null;
  @ApiPropertyOptional({ type: Object }) clinicSnapshot?: Record<
    string,
    unknown
  > | null;

  @ApiPropertyOptional() pdfFilePath?: string | null;

  @ApiPropertyOptional() sentAt?: Date | null;
  @ApiPropertyOptional() approvedAt?: Date | null;
  @ApiPropertyOptional() rejectedAt?: Date | null;
  @ApiPropertyOptional() rejectionReason?: string | null;

  @ApiProperty() createdById!: string;
  @ApiPropertyOptional() approvedById?: string | null;
  @ApiPropertyOptional() rejectedById?: string | null;

  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;

  @ApiPropertyOptional({ description: 'Applied loyalty percentage snapshot' })
  loyaltyDiscountPercent?: string | null;
  @ApiPropertyOptional({ description: 'Applied loyalty amount snapshot' })
  loyaltyDiscountAmount?: string | null;
  @ApiPropertyOptional({ description: 'Quarter year that earned the reward' })
  loyaltySourceYear?: number | null;
  @ApiPropertyOptional({
    description: 'Quarter number (1-4) that earned the reward',
  })
  loyaltySourceQuarter?: number | null;

  @ApiPropertyOptional({
    description:
      'The study (fee + CBCT, HT) taken off the pack price, frozen when the pack was attached (Decimal string). null: nothing deducted.',
  })
  studyDeductionHt?: string | null;

  @ApiPropertyOptional({
    description:
      'Pack quotes: the TTC the plan covers (Decimal string). Legacy quotes: null.',
  })
  totalPrice?: string | null;
  @ApiProperty({
    description:
      'TTC settled so far: Σ (amount + withholdingAmount) of successful payments (Decimal string).',
  })
  paidAmount!: string;
  @ApiPropertyOptional({
    description: 'totalPrice - paidAmount (Decimal string)',
  })
  remainingAmount?: string | null;

  // ── Computed on every response (not stored) ──────────────────
  @ApiProperty({
    description:
      'A payment attempt that may still settle exists (pending, unknown or awaiting confirmation).',
  })
  hasPaymentInFlight!: boolean;
  @ApiProperty({
    description: 'TTC settled so far, as a number (= paidAmount).',
  })
  receivedAmount!: number;
  @ApiProperty({
    description:
      'No successful and no in-progress payment: the quote may be deleted (POST quotations/:id/cancel).',
  })
  canDelete!: boolean;
  @ApiProperty({
    description:
      'Sent or approved with nothing received and nothing in progress: the quote may be recalled to draft.',
  })
  canRecall!: boolean;

  @ApiProperty({
    description:
      'A re-plan of the unpaid part can still give its installments steps: true for an unlimited pack, false once the kept (paid or cancelled) batches cover every step.',
  })
  freeStepsForReplan!: boolean;
}

// ─── Pack attachment + payment plan configuration ────────────────
// Admin-only DTOs added in the packs/payments rollout. The service
// computes price from the selected (pack, archType) — the client
// NEVER provides an amount.

/**
 * Attach a pack + arch to a quotation. Service looks up the active
 * PackPrice, snapshots its fields onto the Quotation, sets totalPrice
 * (TTC). Refused once money was received or while a payment is in
 * progress — those gates are enforced server-side.
 */
export class AttachPackToQuotationDto {
  @ApiProperty()
  @IsString()
  packId!: string;

  // archType is OPTIONAL now — the admin UI shows a single price per
  // pack (no arch picker), so callers default to two_arches. The
  // enum stays in the schema for backward compatibility with legacy
  // quotations + the historical PDF "(Single arch)" suffix, but new
  // attachments don't need to pass it.
  @ApiPropertyOptional({
    enum: ArchType,
    default: ArchType.two_arches,
    description:
      'Defaults to two_arches when omitted — the canonical pricing unit.',
  })
  @IsOptional()
  @IsEnum(ArchType)
  archType?: ArchType;
}

/**
 * Step range linked to a single installment. Declared BEFORE
 * PaymentPlanInstallmentDto so the `@Type(() => PaymentPlanBatchDto)`
 * decorator metadata emitted by tsc resolves at class-definition time
 * — referencing it from a later class triggers a `ReferenceError:
 * Cannot access ... before initialization` TDZ crash at module load.
 */
export class PaymentPlanBatchDto {
  @ApiProperty({ example: 1, description: '1-based step index' })
  @IsInt()
  @Min(1)
  fromStep!: number;

  @ApiProperty({ example: 8 })
  @IsInt()
  @Min(1)
  toStep!: number;
}

/**
 * One row of the installment plan. `batch.fromStep`/`toStep` carry
 * the linked step batch range — the service enforces that:
 *   • ranges within the plan are disjoint, paid batches included
 *   • every step ≤ pack.maxStepsPerArch (when not unlimited)
 *   • Σ amounts == quote.totalPrice − Σ paid installments (the whole
 *     totalPrice while nothing is paid), within 0.001
 *
 * Paid installments are never sent: they are kept as they are, and the
 * rows sent here replace every unpaid one.
 *
 * `availableFrom` defaults to "now" when omitted, but for installments
 * 2+ the admin typically sets a later date.
 */
export class PaymentPlanInstallmentDto {
  @ApiProperty({ example: '350.000' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Type(() => Number)
  amount!: number;

  @ApiPropertyOptional({ example: '2026-06-01T00:00:00Z' })
  @IsOptional()
  @IsDateString()
  availableFrom?: string;

  @ApiPropertyOptional({ example: '2026-06-15T00:00:00Z' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiProperty()
  @ValidateNested()
  @Type(() => PaymentPlanBatchDto)
  batch!: PaymentPlanBatchDto;
}

export class ConfigurePaymentPlanDto {
  @ApiProperty({ enum: PaymentMode })
  @IsEnum(PaymentMode)
  paymentMode!: PaymentMode;

  // FULL_PAYMENT requires exactly one installment covering the whole
  // step range. INSTALLMENTS requires 2+; the service enforces both.
  // Once installments are paid these count the NEW rows only:
  // FULL_PAYMENT = the balance in one row, INSTALLMENTS = 1+ rows.
  @ApiProperty({
    type: [PaymentPlanInstallmentDto],
    description:
      'The new unpaid installments. Paid ones are kept and must not be repeated here.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => PaymentPlanInstallmentDto)
  installments!: PaymentPlanInstallmentDto[];
}

// ─── Payment-plan installments: their latest bank transfer ────────────────

/**
 * `latestTransfer` of each installment of GET quotations/:id/installments
 * (CONTRACT §2.1, quote-money.ts withLatestTransfers): its latest
 * bank-transfer declaration, null when it has none. Never a file path.
 */
export class InstallmentLatestTransferDto {
  @ApiProperty()
  paymentId!: string;

  @ApiProperty({ enum: PaymentRecordStatus })
  status!: PaymentRecordStatus;

  @ApiProperty({
    enum: TRANSFER_STATES,
    description:
      'State of THIS declaration (a withdrawn one reads awaiting_receipt). The installment itself is paid once its status is paid, whatever the method.',
  })
  state!: TransferState;

  @ApiProperty({ type: Date, nullable: true })
  declaredAt!: Date | null;

  @ApiProperty({
    type: Date,
    nullable: true,
    description: 'The FIRST time an admin opened the receipt ("À vérifier").',
  })
  reviewOpenedAt!: Date | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "The admin's reason, on a refused declaration only.",
  })
  rejectionReason!: string | null;

  @ApiProperty({
    description:
      'A receipt is attached; read it through GET payments/:paymentId/proof.',
  })
  hasProof!: boolean;
}
