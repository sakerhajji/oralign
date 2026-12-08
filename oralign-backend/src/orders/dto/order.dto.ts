import { ApiProperty, PartialType } from '@nestjs/swagger';
import {
  ArchTreatment,
  MediaProcessingStatus,
  OrderFileCategory,
  OrderStatus,
  OrderType,
  PatientStage,
  PaymentMethod,
  ToothInstructionType,
  TreatmentPlanStatus,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { rawBoolean } from '../../common/dto/query-transforms';
import type { DoctorSummary } from '../../common/doctor/doctor-identity';
import { ExpectedCashDto } from '../../payments/dto/payment.dto';
import type { ChargeStatus } from '../supplemental/supplemental-charge.rules';

const normalizeOptionalString = (value: unknown) => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class ToothInstructionDto {
  @ApiProperty({ example: 11, description: 'FDI tooth number' })
  @Type(() => Number)
  @IsInt()
  @Min(11)
  @Max(48)
  toothNumber!: number;

  @ApiProperty({ enum: ToothInstructionType })
  @IsEnum(ToothInstructionType)
  type!: ToothInstructionType;

  @ApiProperty({
    required: false,
    description:
      'Optional numeric/text value. Required by `ipr_value` (admin-added IPR in mm).',
    example: '0.2',
  })
  @IsOptional()
  @IsString()
  value?: string | null;

  @ApiProperty({
    required: false,
    description: 'Free-text note attached to this per-tooth instruction.',
  })
  @IsOptional()
  @IsString()
  note?: string | null;
}

export class UpdateToothInstructionsDto {
  @ApiProperty({ type: [ToothInstructionDto] })
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ToothInstructionDto)
  instructions!: ToothInstructionDto[];

  /**
   * Optional list of `ToothInstructionType` values the caller "owns" on
   * this save. When provided, the endpoint's REPLACE-ALL semantics is
   * scoped to ONLY these types — rows of other types are preserved.
   *
   * Without this scope, the order edit page (doctor edits) and the
   * treatment-plan editor (planner edits) cannot coexist on the same
   * order: each save would wipe the other side's data.
   *
   * Concretely:
   *   • Order wizard sends `[NO_ATTACHMENTS, DO_NOT_MOVE, NO_IPR, EXTRACT]`
   *     → planner-set ATTACHMENT rows are kept untouched.
   *   • Treatment-plan editor sends `[ATTACHMENT]`
   *     → doctor-set prescription rows are kept untouched.
   *
   * When omitted, the endpoint falls back to the legacy delete-all
   * behaviour so older / unmigrated clients keep working. The
   * `instructions` payload itself must still respect the array max
   * size + per-row uniqueness rules either way.
   */
  @ApiProperty({
    enum: ToothInstructionType,
    isArray: true,
    required: false,
    description:
      'Limits the REPLACE-ALL scope to these instruction types. ' +
      'Rows of other types are preserved. Omit for legacy delete-all behaviour.',
  })
  @IsOptional()
  @IsArray()
  @IsEnum(ToothInstructionType, { each: true })
  replaceTypes?: ToothInstructionType[];
}

export class CreateOrderDto {
  @ApiProperty({ required: false, description: 'Optional admin order code' })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  @MinLength(3)
  orderCode?: string;

  @ApiProperty({ required: false, description: 'Admin-only dentist owner' })
  @IsOptional()
  @IsString()
  doctorId?: string;

  @ApiProperty({ description: 'Patient ID' })
  @IsString()
  patientId!: string;

  @ApiProperty({ enum: PatientStage, required: false })
  @IsOptional()
  @IsEnum(PatientStage)
  patientStage?: PatientStage;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  chiefComplaint?: string;

  @ApiProperty({ enum: ArchTreatment, required: false })
  @IsOptional()
  @IsEnum(ArchTreatment)
  archTreatment?: ArchTreatment;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  treatBothArch?: boolean;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  treatmentPlan?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  dontMoveOption?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  apRelationship?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  anteroposteriorRelationship?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  elastics?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  openBite?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  midline?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  ipr?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  biteRamps?: string;

  @ApiProperty({
    required: false,
    description:
      'Expansion plan. Encoded as a short structured string by the wizard ' +
      '(e.g. "Both — anterior priority") or "No expansion" when none is needed.',
  })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  expansion?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  crossbite?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  spaces?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  extractions?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  specialInstructions?: string;

  @ApiProperty({ required: false })
  @Transform(({ value }: { value: unknown }) => normalizeOptionalString(value))
  @IsOptional()
  @IsString()
  additionalInstructions?: string;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  useCbctWithScans?: boolean;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  wantsManufacturing?: boolean;

  @ApiProperty({ type: [String], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  materials?: string[];

  @ApiProperty({ type: [ToothInstructionDto], required: false })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ToothInstructionDto)
  toothInstructions?: ToothInstructionDto[];
}

export class UpdateOrderDto extends PartialType(CreateOrderDto) {}

/**
 * Body for POST /orders/:id/submit. The doctor must accept the General
 * Terms & Conditions before an order can leave the draft state — the
 * service rejects the submit when this is anything other than `true`.
 */
export class SubmitOrderDto {
  @ApiProperty({
    description:
      'The doctor accepted the General Terms & Conditions. Must be true.',
  })
  @IsBoolean()
  termsAccepted!: boolean;
}

/**
 * Body for POST /orders/:id/files/chunked — opens (or resumes) a
 * chunked/resumable upload session for one large file. The DECLARED
 * name + size are validated with the same rules as the single-shot
 * upload before any byte is transferred; the response carries the
 * server-owned chunk size plus the indexes already received, so an
 * interrupted upload continues instead of restarting.
 */
export class InitChunkedUploadDto {
  @ApiProperty({ description: 'Original client file name (no paths).' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;

  @ApiProperty({ description: 'Total file size in bytes.' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  size!: number;

  @ApiProperty({ required: false, description: 'Client-reported MIME type.' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  mimeType?: string;

  @ApiProperty({ enum: OrderFileCategory })
  @IsEnum(OrderFileCategory)
  category!: OrderFileCategory;
}

/**
 * Body for POST /orders/:id/treatment-fee/pay.
 *
 * SECURITY (audit M-4): the amount is intentionally NOT accepted from the
 * client — it is computed server-side from the configured treatment fee.
 * The strict global ValidationPipe (whitelist + forbidNonWhitelisted)
 * rejects any extra `amount` field a client tries to smuggle in.
 */
export class PayTreatmentFeeDto {
  @ApiProperty({
    enum: PaymentMethod,
    description:
      'cash / cheque: admin only. bank_transfer: records the intent. card: refused (hosted checkout).',
  })
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @ApiProperty({
    required: false,
    type: Boolean,
    default: false,
    description:
      'Apply the retenue à la source: rate and amount computed server-side, treatmentFeeAmount is then the cash (due + stamp - retenue; the retenue is on the TTC without the stamp). 400 WITHHOLDING_DISABLED when the company rate is 0.',
  })
  @IsOptional()
  @Transform(rawBoolean)
  @IsBoolean()
  applyWithholding?: boolean;
}

/**
 * Text fields of POST /orders/:id/treatment-fee/proof (multipart; the
 * `proof` file rides beside them). The amount is never one of them.
 */
export class TreatmentFeeProofDto extends ExpectedCashDto {
  // Multipart: read raw so the string "false" stays false.
  @ApiProperty({
    required: false,
    type: Boolean,
    default: false,
    description:
      'Apply the retenue à la source to the declared transfer. Multipart string "true" / "false".',
  })
  @IsOptional()
  @Transform(rawBoolean)
  @IsBoolean()
  applyWithholding?: boolean;
}

// ── Sort fields the list endpoint honours ────────────────────────
// Tied to columns the orders list page surfaces — keeping the enum
// narrow means a typo in the client falls through to the default
// `createdAt DESC` rather than silently producing nonsense ordering.
export enum OrderSortField {
  createdAt = 'createdAt',
  updatedAt = 'updatedAt',
  orderCode = 'orderCode',
  status = 'status',
}

export enum SortOrder {
  asc = 'asc',
  desc = 'desc',
}

export class OrderFilterDto {
  @ApiProperty({ required: false, default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  doctorId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  patientId?: string;

  @ApiProperty({ enum: OrderStatus, required: false })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  // Multi-status filter — the Orders page tab strip groups several
  // raw statuses under one tab (e.g. the "Treatment plan" tab covers
  // PLANNING + READY + REVISION_REQUESTED + APPROVED so a row
  // anywhere in that phase shows up).
  //
  // Frontend serialisation shapes we normalise here:
  //   1. ?statuses=finished                → string  → ['finished']
  //   2. ?statuses=a&statuses=b            → string[] → ['a','b']
  //   3. ?statuses[]=finished              → string[] (qs unwraps brackets)
  //   4. ?statuses[0]=a&statuses[1]=b      → { '0':'a','1':'b' } (qs's
  //                                          indexed-bracket shape — used
  //                                          when the axios serializer
  //                                          emits indices). We pull the
  //                                          values back out so the
  //                                          downstream filter sees an
  //                                          array no matter what hit
  //                                          the wire.
  //   5. ?statuses=                        → empty string → undefined
  @ApiProperty({ enum: OrderStatus, isArray: true, required: false })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (Array.isArray(value)) {
      const cleaned = (value as unknown[]).filter(
        (v) => v !== undefined && v !== null && v !== '',
      );
      return cleaned.length > 0 ? cleaned : undefined;
    }
    if (typeof value === 'object') {
      // qs's indexed-bracket shape comes through as a plain object —
      // `Object.values()` gives back the array we expected to receive.
      const values = Object.values(value as Record<string, unknown>).filter(
        (v) => v !== undefined && v !== null && v !== '',
      );
      return values.length > 0 ? values : undefined;
    }
    return [value as unknown];
  })
  @IsEnum(OrderStatus, { each: true })
  statuses?: OrderStatus[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  orderCode?: string;

  // ── Sort + pagination plumbing ─────────────────────────────────
  // Whitelist of sort fields keeps the SQL generator safe — Prisma
  // throws if `orderBy` contains an unknown field, but stronger to
  // reject at the DTO boundary with a clear validation error.
  @ApiProperty({
    enum: OrderSortField,
    required: false,
    default: OrderSortField.createdAt,
  })
  @IsOptional()
  @IsEnum(OrderSortField)
  sortBy?: OrderSortField;

  @ApiProperty({ enum: SortOrder, required: false, default: SortOrder.desc })
  @IsOptional()
  @IsEnum(SortOrder)
  sortOrder?: SortOrder;

  // ── Date range filter (createdAt) ───────────────────────────────
  // ISO 8601 string ("2024-05-22" or "2024-05-22T00:00:00Z"). The
  // service builds an inclusive `[from, to]` gte/lte pair so the
  // semantics match "orders created between these two days" (no
  // off-by-one timezone surprises — both bounds in UTC).
  @ApiProperty({ required: false, example: '2024-05-22' })
  @IsOptional()
  @IsString()
  createdFrom?: string;

  @ApiProperty({ required: false, example: '2024-06-22' })
  @IsOptional()
  @IsString()
  createdTo?: string;

  // ── Trash bin filter ────────────────────────────────────────────
  // Admin-only behaviour at the service layer — a dentist passing
  // this flag still sees only their own non-deleted rows. When set
  // to `true` the response surfaces ONLY soft-deleted orders so the
  // admin can review / restore / hard-delete from the same list.
  @ApiProperty({
    required: false,
    description:
      'Admin only — return only soft-deleted orders (deletedAt is set). Used to render the trash-bin view.',
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeDeleted?: boolean;
}

export class UploadOrderFilesQueryDto {
  @ApiProperty({ enum: OrderFileCategory, required: false, default: 'other' })
  @IsOptional()
  @IsEnum(OrderFileCategory)
  category?: OrderFileCategory;
}

/**
 * Admin override of the order status. Used to roll an order forward
 * past a stuck step (e.g. fabrication never auto-promoted) or backward
 * to fix an operator mistake (e.g. canceled by accident).
 *
 * `reason` is logged for auditability; we don't have an order-history
 * table yet, so it's kept as a free-text field that's surfaced in the
 * backend logs.
 */
export class UpdateOrderStatusDto {
  @ApiProperty({ enum: OrderStatus, description: 'Target lifecycle status' })
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  @ApiProperty({
    required: false,
    description: 'Reason for the change (audit log only).',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  reason?: string;
}

/**
 * Bulk admin action — bump the lifecycle status of N orders at once.
 * Capped at 200 IDs per call to keep the SELECT FOR UPDATE inside the
 * transaction tractable; the orders page batches selections to that
 * limit too. Bigger jobs should go through a scheduled task.
 */
export class BulkUpdateOrderStatusDto {
  @ApiProperty({ type: [String], description: 'Order IDs to update' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  ids!: string[];

  @ApiProperty({ enum: OrderStatus })
  @IsEnum(OrderStatus)
  status!: OrderStatus;

  @ApiProperty({ required: false, description: 'Reason for audit log.' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  reason?: string;
}

/**
 * Bulk soft-delete. Same cap as the status DTO; the service maps each
 * id to `deletedAt = NOW()` inside a single transaction so partial
 * results never leak (every row succeeds or none do).
 */
export class BulkDeleteOrdersDto {
  @ApiProperty({ type: [String], description: 'Order IDs to delete' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  ids!: string[];
}

/**
 * Bulk restore — clears `deletedAt` on N soft-deleted orders so they
 * re-appear in the active list. Idempotent on already-live rows.
 */
export class BulkRestoreOrdersDto {
  @ApiProperty({ type: [String], description: 'Order IDs to restore' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  ids!: string[];
}

/**
 * Bulk PERMANENT delete — irrecoverable hard-delete + file blob cleanup
 * for N orders. Capped lower than the soft-delete bucket because the
 * blast radius (FK cascades + filesystem writes) is bigger, and the UX
 * already forces a confirm dialog before this fires.
 */
export class BulkPermanentDeleteOrdersDto {
  @ApiProperty({
    type: [String],
    description: 'Order IDs to permanently delete',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @IsString({ each: true })
  ids!: string[];
}

/** Per-variant facts exposed over the API — never the disk path. */
export class OrderFileVariantDto {
  @ApiProperty({ required: false })
  width?: number;
  @ApiProperty({ required: false })
  height?: number;
  @ApiProperty({ required: false })
  sizeBytes?: number;
  @ApiProperty({ required: false, example: 'webp' })
  format?: string;
}

export class OrderFileResponseDto {
  @ApiProperty()
  id!: string;
  @ApiProperty({ enum: OrderFileCategory })
  category!: OrderFileCategory;
  @ApiProperty()
  originalName!: string;
  @ApiProperty()
  fileName!: string;
  @ApiProperty()
  relativePath!: string;
  @ApiProperty()
  mimeType!: string;
  @ApiProperty()
  size!: number;
  @ApiProperty()
  createdAt!: Date;

  // ── Media-optimization pipeline ──────────────────────────────────
  @ApiProperty({
    required: false,
    description:
      'Clean ordered filename (Patient_Category_NNN.ext). Downloads are ' +
      'saved under this name; legacy rows fall back to originalName.',
  })
  generatedName?: string;
  @ApiProperty({
    description: 'Per order+category upload sequence (0 on legacy rows)',
  })
  orderIndex!: number;
  @ApiProperty({ required: false, description: 'Original image width (px)' })
  width?: number;
  @ApiProperty({ required: false, description: 'Original image height (px)' })
  height?: number;
  @ApiProperty({
    required: false,
    enum: MediaProcessingStatus,
    description:
      'pending | processing | completed | failed — absent when the ' +
      'pipeline does not apply to this file type.',
  })
  processingStatus?: MediaProcessingStatus;
  @ApiProperty({
    required: false,
    description:
      'Available derived artefacts keyed by name (thumb | md | lg | avif ' +
      '| model), each { width?, height?, sizeBytes?, format? }. Fetch via ' +
      'the download endpoint with ?variant=<name>.',
  })
  variants?: Record<string, OrderFileVariantDto>;
  @ApiProperty({
    required: false,
    description:
      'Safe type-specific metadata: zip → entryCount/topLevelEntries/' +
      'totalUncompressedBytes/suspicious; stl/ply/obj → format/' +
      'triangleCount/vertexCount/bbox (+ hasColors, pointCloud when true).',
  })
  mediaMetadata?: Record<string, unknown>;
}

/**
 * Welcome gift as frozen on the order at submit time (Decimal → Number at
 * the DTO boundary, like the other money fields).
 */
export class OrderWelcomeGiftDto {
  @ApiProperty()
  appliedAt!: Date;
  @ApiProperty({ example: 300, description: 'Waived treatment fee.' })
  treatmentFee!: number;
  @ApiProperty({
    example: 50,
    description: 'Waived CBCT supplement (0 when the order has no CBCT).',
  })
  cbctFee!: number;
  @ApiProperty({ example: 350, description: 'treatmentFee + cbctFee.' })
  total!: number;
  @ApiProperty({ example: 'TND' })
  currency!: string;
  @ApiProperty({
    description:
      "True when the gifted case was the doctor's very first submitted case (drives the copy).",
  })
  firstCase!: boolean;
}

/**
 * The order's doctor (order.mapper orderDoctorOf): the shared DoctorSummary
 * (DECISIONS §6) for admins and the owning dentist, plus `clinicName`;
 * every other reader (an assigned designer, the lab exports) gets id,
 * fullName, email and clinicName only, so the summary fields are optional.
 */
export type OrderDoctorDto = Pick<DoctorSummary, 'id' | 'fullName' | 'email'> &
  Partial<Omit<DoctorSummary, 'id' | 'fullName' | 'email'>> & {
    /** The live practice name (absent without a practice profile). */
    clinicName?: string;
  };

/** The statuses of a supplemental child's charge (C3). */
export const CHARGE_STATUSES: readonly ChargeStatus[] = [
  'needs_amount',
  'quoted',
  'payable',
  'refused',
  'awaiting',
  'paid',
];

/** A supplemental child's charge on the order DTO (C3). */
export class OrderSupplementalChargeDto {
  @ApiProperty({
    enum: CHARGE_STATUSES,
    description:
      'needs_amount (no price yet), quoted (paid through its quote), payable, refused (the last transfer was refused), awaiting (a transfer awaits the admin), paid.',
  })
  status!: ChargeStatus;

  @ApiProperty({
    type: Number,
    nullable: true,
    example: 120,
    description: 'The HT price the admin set; null while it is not set.',
  })
  ht!: number | null;
}

export class OrderResponseDto {
  @ApiProperty()
  id!: string;
  @ApiProperty()
  orderCode!: string;
  @ApiProperty()
  doctorId!: string;
  @ApiProperty()
  patientId!: string;
  @ApiProperty({ required: false })
  assignedDesignerId?: string;
  @ApiProperty({ enum: OrderStatus })
  status!: OrderStatus;
  @ApiProperty({ enum: OrderType })
  orderType!: OrderType;
  @ApiProperty({ required: false })
  parentOrderId?: string;
  @ApiProperty({ enum: PatientStage, required: false })
  patientStage?: PatientStage;
  @ApiProperty({ required: false })
  chiefComplaint?: string;
  @ApiProperty({ enum: ArchTreatment, required: false })
  archTreatment?: ArchTreatment;
  @ApiProperty()
  treatBothArch!: boolean;
  @ApiProperty({ required: false })
  treatmentPlan?: string;
  @ApiProperty({ required: false })
  dontMoveOption?: string;
  @ApiProperty({ required: false })
  apRelationship?: string;
  @ApiProperty({ required: false })
  anteroposteriorRelationship?: string;
  @ApiProperty({ required: false })
  elastics?: string;
  @ApiProperty({ required: false })
  openBite?: string;
  @ApiProperty({ required: false })
  midline?: string;
  @ApiProperty({ required: false })
  ipr?: string;
  @ApiProperty({ required: false })
  biteRamps?: string;
  @ApiProperty({ required: false })
  expansion?: string;
  @ApiProperty({ required: false })
  crossbite?: string;
  @ApiProperty({ required: false })
  spaces?: string;
  @ApiProperty({ required: false })
  extractions?: string;
  @ApiProperty({ required: false })
  specialInstructions?: string;
  @ApiProperty({ required: false })
  additionalInstructions?: string;
  @ApiProperty()
  useCbctWithScans!: boolean;
  @ApiProperty()
  wantsManufacturing!: boolean;
  @ApiProperty({ type: [String] })
  materials!: string[];
  @ApiProperty({ type: [ToothInstructionDto] })
  toothInstructions!: ToothInstructionDto[];
  @ApiProperty({ type: [OrderFileResponseDto] })
  files!: OrderFileResponseDto[];
  @ApiProperty({
    required: false,
    type: Object,
    description:
      'The doctor, read live (DoctorSummary, DECISIONS §6). Admins and the owning dentist: id, fullName, email (login), phone (account), avatarUrl, isActive, deletedAt, clinic, contactPhone / contactEmail (practice first, account as fallback) and clinicName. Other readers (an assigned designer): id, fullName, email and clinicName only.',
  })
  doctor?: OrderDoctorDto;
  @ApiProperty({ required: false })
  patient?: {
    id: string;
    fullName: string;
    email?: string;
    phone?: string;
    gender?: string;
    dateOfBirth?: Date;
    profilePhotoUrl?: string;
  };
  @ApiProperty()
  createdAt!: Date;
  @ApiProperty()
  updatedAt!: Date;
  @ApiProperty({ required: false })
  submittedAt?: Date;
  @ApiProperty({ required: false })
  coverageStartedAt?: Date;
  @ApiProperty({ required: false })
  coverageExpiresAt?: Date;
  @ApiProperty({
    required: false,
    description:
      'When the treatment fee was marked paid; gates treatment-plan creation.',
  })
  treatmentFeePaidAt?: Date;
  @ApiProperty({
    required: false,
    description:
      'Cash collected for the treatment fee (fee due + droit de timbre - retenue), snapshotted at payment time. Fee due = this + treatmentFeeWithholdingAmount - treatmentFeeStampAmount.',
  })
  treatmentFeeAmount?: number;
  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    description:
      'Retenue à la source rate (%) applied on the treatment fee; null when none.',
  })
  treatmentFeeWithholdingRate?: number | null;
  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    description:
      'Retenue à la source amount kept back on the treatment fee (computed on the fee due, stamp excluded); null when none.',
  })
  treatmentFeeWithholdingAmount?: number | null;
  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    description:
      'Droit de timbre charged on top of the treatment fee with its payment; null when nothing was paid or declared, or on fees paid before 2026-11-20 (no stamp then).',
  })
  treatmentFeeStampAmount?: number | null;
  @ApiProperty({
    required: false,
    description:
      'CBCT supplement price snapshotted server-side when CBCT was requested on the draft order. Absent when CBCT is not requested or the paid supplement is disabled.',
  })
  cbctFeeAmount?: number;
  @ApiProperty({
    required: false,
    description: 'Currency of the CBCT supplement snapshot.',
  })
  cbctFeeCurrency?: string;
  @ApiProperty({
    required: false,
    description:
      'Treatment fee payment method (reuses installment Payment enum).',
  })
  treatmentFeePaymentMethod?: string;
  @ApiProperty({
    required: false,
    description: 'Treatment fee payment lifecycle status.',
  })
  treatmentFeePaymentStatus?: string;
  @ApiProperty({
    required: false,
    description:
      'Relative path to bank-transfer receipt for the treatment fee.',
  })
  treatmentFeeProofPath?: string;
  @ApiProperty({
    type: OrderWelcomeGiftDto,
    required: false,
    nullable: true,
    description:
      'Welcome gift (once per doctor): the treatment fee and CBCT supplement waived on this order. Null when not applied.',
  })
  welcomeGift?: OrderWelcomeGiftDto | null;

  // ── TVA snapshot of the fee (C3, D14) ──────────────────────────────────────
  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    example: 19,
    description:
      'TVA rate (%) the paid or declared fee was priced at; null on a legacy fee (priced TTC) or when nothing was paid or declared.',
  })
  treatmentFeeTvaRate?: number | null;
  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    example: 300,
    description:
      'HT of the fee line (a child: its charge) in the snapshot; 0 when the fee line was omitted (a CBCT-only charge); null without a snapshot.',
  })
  treatmentFeeHt?: number | null;
  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    example: 50,
    description:
      'HT of the CBCT line in the snapshot; null when there is no CBCT or no snapshot.',
  })
  treatmentFeeCbctHt?: number | null;
  @ApiProperty({
    required: false,
    nullable: true,
    enum: ['ht', 'ttc'],
    description:
      "How the stored fee amounts read: 'ht' (snapshot set, TVA added on top), 'ttc' (legacy), null when nothing was paid or declared.",
  })
  feeBasis?: 'ht' | 'ttc' | null;
  @ApiProperty({
    required: false,
    enum: ['ht', 'ttc'],
    description:
      "How cbctFeeAmount reads: 'ttc' on a legacy settlement or a gift that waived it as stored, else 'ht'.",
  })
  cbctBasis?: 'ht' | 'ttc';
  @ApiProperty({
    required: false,
    nullable: true,
    type: OrderSupplementalChargeDto,
    description:
      'The charge of a supplemental child; null on an initial order, on a child that carries no charge and on an abandoned unpaid child.',
  })
  supplementalCharge?: OrderSupplementalChargeDto | null;

  // ── Notification badges shown in the orders list ───────────────────────────
  // Computed server-side so the table doesn't have to issue per-row calls to
  // fetch each order's latest plan. `latestPlanStatus` drives the doctor's
  // "Action required" / "Approved" chip; `treatmentPlansCount` shows when
  // designers have started planning even if no plan is yet "ready".
  @ApiProperty({
    enum: TreatmentPlanStatus,
    required: false,
    description: 'Status of the most recent treatment plan, if any.',
  })
  latestPlanStatus?: TreatmentPlanStatus;

  @ApiProperty({
    required: false,
    description: 'Number of treatment-plan revisions started for this order.',
  })
  treatmentPlansCount?: number;

  /** Set when the order is in the trash (soft-deleted). */
  @ApiProperty({ required: false, nullable: true })
  deletedAt?: Date | null;
}
