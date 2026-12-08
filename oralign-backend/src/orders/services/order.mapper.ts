import {
  OrderFile,
  OrderStatus,
  OrderType,
  PaymentRecordStatus,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  TreatmentPlanStatus,
  UserRole,
} from '@prisma/client';
import { isAdmin, type Caller } from '../../common/access/caller';
import {
  DOCTOR_SUMMARY_SELECT,
  toDoctorSummary,
  type DoctorSummaryRow,
} from '../../common/doctor/doctor-identity';
import { canReadReceipt } from '../../payments/services/transfer-rules';
import { hasChargeSnapshot } from '../../payments/services/order-charge';
import {
  type OrderDoctorDto,
  OrderFileResponseDto,
  OrderResponseDto,
  type OrderSupplementalChargeDto,
  OrderWelcomeGiftDto,
} from '../dto/order.dto';
import type { OrderTreatmentFeeTransferDto } from '../dto/treatment-fee.dto';
import {
  chargeStatusOf,
  hasLiveQuote,
} from '../supplemental/supplemental-charge.rules';
import { currentFeeRefusal, feeFacts } from './treatment-fee-transfer';
import { MediaVariantInfo } from '../../media/media.types';

/**
 * Order read model + DTO mapping, shared by every order-domain service
 * (core, files, export, treatment fee). Pure functions — no I/O, no DI —
 * so the services can stay focused on their own rules and the DTO shape
 * is defined exactly once.
 */

export const orderInclude = Prisma.validator<Prisma.DentalOrderInclude>()({
  // The shared live summary (DECISIONS §6); orderDoctorOf decides how much
  // of it each reader gets.
  doctor: { select: DOCTOR_SUMMARY_SELECT },
  patient: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      gender: true,
      dateOfBirth: true,
      profilePhotoUrl: true,
    },
  },
  toothInstructions: {
    select: { toothNumber: true, type: true, value: true, note: true },
    orderBy: [{ toothNumber: 'asc' }, { type: 'asc' }],
  },
  files: {
    where: { deletedAt: null },
    // Saved upload order first (orderIndex is per order+category); the
    // createdAt tie-break keeps legacy rows (all index 0) stable.
    orderBy: [{ orderIndex: 'asc' }, { createdAt: 'asc' }],
  },
  // Used to compute notification badges in the orders list. `take: 1` keeps
  // the join tiny — Postgres only fetches one row per order, so this scales
  // with page size, not with plan-history size.
  //
  // PENDING plans are excluded: a pending plan is the planner's in-progress
  // draft, not a plan that has been issued to the doctor. Counting / badging
  // it would (a) leak a phantom "2nd treatment" to the doctor's tab and (b)
  // raise a premature "action required" dot. Planners still see every plan
  // (incl. drafts) via TreatmentPlanService.listForOrder + the always-on
  // treatment-plans tab, so nothing is hidden from them.
  treatmentPlans: {
    where: { deletedAt: null, status: { not: TreatmentPlanStatus.pending } },
    select: { id: true, status: true },
    orderBy: { version: 'desc' },
    take: 1,
  },
  _count: {
    select: {
      treatmentPlans: {
        where: {
          deletedAt: null,
          status: { not: TreatmentPlanStatus.pending },
        },
      },
    },
  },
  // The charge facts of a supplemental child (C3 supplementalCharge, the
  // fee-rails guard, GET treatment-fee/due): the request's review and
  // price, the child's quote, the parent's code (fee bells, fee rows).
  // supplementalChildInclude widens the first and the last.
  supplementalRequest: {
    select: {
      reviewStatus: true,
      coverageStatus: true,
      chargeHt: true,
      chargeNote: true,
    },
  },
  quotation: { select: { status: true, deletedAt: true } },
  parentOrder: { select: { orderCode: true } },
});

export type OrderWithRelations = Prisma.DentalOrderGetPayload<{
  include: typeof orderInclude;
}>;

/** An order as the API returns it: the DTO plus its fee-transfer fields. */
export type OrderResponseView = OrderResponseDto & OrderTreatmentFeeTransferDto;

/**
 * The order's doctor as `viewer` reads it, from the shared summary
 * (DECISIONS §6, toDoctorSummary): admins and the owning dentist get the
 * whole summary (account phone, avatar, practice, and the contact to show:
 * practice phone / e-mail first, account as fallback), plus `clinicName`
 * for the existing readers. Any other reader (an assigned designer, the
 * lab ZIP's order-data.json and the order PDF, a caller that passes no
 * viewer) keeps what it read before: the name, the login e-mail and the
 * practice name.
 */
export function orderDoctorOf(
  row: DoctorSummaryRow,
  doctorId: string,
  viewer: Caller | null | undefined,
): OrderDoctorDto {
  const summary = toDoctorSummary(row);
  const clinicName = summary.clinic?.clinicName ?? undefined;
  const seesSummary =
    !!viewer &&
    (isAdmin(viewer) ||
      (viewer.role === UserRole.dentist && viewer.userId === doctorId));
  if (seesSummary) return { ...summary, clinicName };
  return {
    id: summary.id,
    fullName: summary.fullName,
    email: summary.email,
    clinicName,
  };
}

/**
 * The order DTO as `viewer` reads it. The treatment-fee receipt PATH is
 * kept only for the owning dentist and admins (canReadReceipt); every
 * other reader (an assigned designer, the lab ZIP's order-data.json, a
 * caller that passes no viewer) gets `treatmentFeeHasProof` only. The path
 * is never a URL anyway: the file is private and read through GET
 * orders/:id/treatment-fee/proof.
 */
export function mapOrderToDto(
  order: OrderWithRelations,
  viewer?: Caller | null,
): OrderResponseView {
  return {
    id: order.id,
    orderCode: order.orderCode,
    doctorId: order.doctorId,
    patientId: order.patientId,
    assignedDesignerId: order.assignedDesignerId ?? undefined,
    status: order.status,
    orderType: order.orderType,
    parentOrderId: order.parentOrderId ?? undefined,
    patientStage: order.patientStage ?? undefined,
    chiefComplaint: order.chiefComplaint ?? undefined,
    archTreatment: order.archTreatment ?? undefined,
    treatBothArch: order.treatBothArch,
    treatmentPlan: order.treatmentPlan ?? undefined,
    dontMoveOption: order.dontMoveOption ?? undefined,
    apRelationship: order.apRelationship ?? undefined,
    anteroposteriorRelationship: order.anteroposteriorRelationship ?? undefined,
    elastics: order.elastics ?? undefined,
    openBite: order.openBite ?? undefined,
    midline: order.midline ?? undefined,
    ipr: order.ipr ?? undefined,
    biteRamps: order.biteRamps ?? undefined,
    expansion: order.expansion ?? undefined,
    crossbite: order.crossbite ?? undefined,
    spaces: order.spaces ?? undefined,
    extractions: order.extractions ?? undefined,
    specialInstructions: order.specialInstructions ?? undefined,
    additionalInstructions: order.additionalInstructions ?? undefined,
    useCbctWithScans: order.useCbctWithScans,
    wantsManufacturing: order.wantsManufacturing,
    materials: order.materials,
    // Prisma returns nullable columns as `null`, but ToothInstructionDto
    // declares `value?: string` / `note?: string` (i.e. undefined, not
    // null). Coerce here so the DTO shape stays clean and the strict
    // build doesn't reject the assignment.
    toothInstructions: order.toothInstructions.map((i) => ({
      toothNumber: i.toothNumber,
      type: i.type,
      value: i.value ?? undefined,
      note: i.note ?? undefined,
    })),
    files: order.files.map((file) => mapOrderFileToDto(file)),
    doctor: order.doctor
      ? orderDoctorOf(order.doctor, order.doctorId, viewer)
      : undefined,
    patient: {
      id: order.patient.id,
      fullName: order.patient.fullName,
      email: order.patient.email ?? undefined,
      phone: order.patient.phone ?? undefined,
      gender: order.patient.gender ?? undefined,
      dateOfBirth: order.patient.dateOfBirth ?? undefined,
      profilePhotoUrl: order.patient.profilePhotoUrl ?? undefined,
    },
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
    submittedAt: order.submittedAt ?? undefined,
    coverageStartedAt: order.coverageStartedAt ?? undefined,
    coverageExpiresAt: order.coverageExpiresAt ?? undefined,
    treatmentFeePaidAt: order.treatmentFeePaidAt ?? undefined,
    // Decimal → Number at the DTO boundary so the frontend can format
    // it with the rest of the money fields without a Decimal lib.
    treatmentFeeAmount:
      order.treatmentFeeAmount !== null &&
      order.treatmentFeeAmount !== undefined
        ? Number(order.treatmentFeeAmount)
        : undefined,
    // Retenue à la source on the fee (null = not applied) and the stamp
    // charged on top (null before 2026-11-20). The fee due is
    // treatmentFeeAmount (cash) + treatmentFeeWithholdingAmount -
    // treatmentFeeStampAmount.
    treatmentFeeWithholdingRate:
      order.treatmentFeeWithholdingRate !== null &&
      order.treatmentFeeWithholdingRate !== undefined
        ? Number(order.treatmentFeeWithholdingRate)
        : null,
    treatmentFeeWithholdingAmount:
      order.treatmentFeeWithholdingAmount !== null &&
      order.treatmentFeeWithholdingAmount !== undefined
        ? Number(order.treatmentFeeWithholdingAmount)
        : null,
    treatmentFeeStampAmount:
      order.treatmentFeeStampAmount !== null &&
      order.treatmentFeeStampAmount !== undefined
        ? Number(order.treatmentFeeStampAmount)
        : null,
    // CBCT supplement snapshot (Decimal → Number, same convention).
    cbctFeeAmount:
      order.cbctFeeAmount !== null && order.cbctFeeAmount !== undefined
        ? Number(order.cbctFeeAmount)
        : undefined,
    cbctFeeCurrency: order.cbctFeeCurrency ?? undefined,
    treatmentFeePaymentMethod: order.treatmentFeePaymentMethod ?? undefined,
    treatmentFeePaymentStatus: order.treatmentFeePaymentStatus ?? undefined,
    treatmentFeeProofPath: canReadReceipt(viewer, order.doctorId)
      ? (order.treatmentFeeProofPath ?? undefined)
      : undefined,
    ...mapTreatmentFeeTransfer(order),
    ...mapChargeBasis(order),
    welcomeGift: mapWelcomeGift(order),
    // Notification fields used by the orders list to render badges
    // ("Awaiting your review", "Approved", "Replanning requested", …).
    latestPlanStatus: order.treatmentPlans?.[0]?.status ?? undefined,
    treatmentPlansCount: order._count?.treatmentPlans ?? 0,
    deletedAt: order.deletedAt ?? null,
  };
}

/**
 * The fee-transfer fields of an order (spec §1): whether a receipt is
 * attached (never where), the declaration's instants, the refusal and its
 * reason while the fee stands refused (currentFeeRefusal), the retenue
 * threshold snapshot. The state itself is derived by the client
 * (transfer-state.ts mirror) from these and the fee status.
 */
export function mapTreatmentFeeTransfer(order: {
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
  treatmentFeeProofPath: string | null;
  treatmentFeeDeclaredAt: Date | null;
  treatmentFeeReviewOpenedAt: Date | null;
  treatmentFeeRejectedAt: Date | null;
  treatmentFeeRejectionReason: string | null;
  treatmentFeeWithholdingThreshold: Prisma.Decimal | null;
}): OrderTreatmentFeeTransferDto {
  const refusal = currentFeeRefusal(order);
  return {
    treatmentFeeHasProof: Boolean(order.treatmentFeeProofPath),
    treatmentFeeDeclaredAt: order.treatmentFeeDeclaredAt ?? null,
    treatmentFeeReviewOpenedAt: order.treatmentFeeReviewOpenedAt ?? null,
    treatmentFeeRejectedAt: refusal.rejectedAt,
    treatmentFeeRejectionReason: refusal.rejectionReason,
    treatmentFeeWithholdingThreshold:
      order.treatmentFeeWithholdingThreshold !== null &&
      order.treatmentFeeWithholdingThreshold !== undefined
        ? Number(order.treatmentFeeWithholdingThreshold)
        : null,
  };
}

/** A Decimal column as a 3-decimal JSON number; null / absent stay null. */
const decimalOrNull = (value: Prisma.Decimal | null | undefined) =>
  value === null || value === undefined
    ? null
    : Number(new Prisma.Decimal(value).toDecimalPlaces(3).toFixed(3));

/** The order facts feeBasisOf reads. */
export interface FeeBasisFacts {
  treatmentFeeAmount: Prisma.Decimal | null;
  treatmentFeeTvaRate?: Prisma.Decimal | null;
  treatmentFeeHt?: Prisma.Decimal | null;
}

/**
 * How the stored fee amounts read (D14): null when nothing was paid or
 * declared; 'ht' when the TVA snapshot is set (priced HT, TVA added);
 * 'ttc' otherwise (a legacy fee priced while prices included TVA).
 */
export function feeBasisOf(order: FeeBasisFacts): 'ht' | 'ttc' | null {
  if (
    order.treatmentFeeAmount === null ||
    order.treatmentFeeAmount === undefined
  )
    return null;
  return hasChargeSnapshot(order) ? 'ht' : 'ttc';
}

/** The order facts cbctBasisOf reads. */
export interface CbctBasisFacts extends FeeBasisFacts {
  cbctFeeAmount: Prisma.Decimal | null;
  welcomeGiftAppliedAt: Date | null;
  welcomeGiftCbctFee: Prisma.Decimal | null;
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
}

/**
 * How `cbctFeeAmount` reads (D14). A gift order: the waiver froze the TTC
 * of the CBCT, so a waiver above the stored amount means the stored amount
 * is HT ('ht'), an equal one that it is TTC ('ttc'). Paid or awaiting: HT
 * when the snapshot is set, TTC on a legacy settlement. Otherwise the
 * stored snapshot is the HT price the payment will add TVA to.
 */
export function cbctBasisOf(order: CbctBasisFacts): 'ht' | 'ttc' {
  if (order.welcomeGiftAppliedAt) {
    const gift = new Prisma.Decimal(order.welcomeGiftCbctFee ?? 0);
    const stored = new Prisma.Decimal(order.cbctFeeAmount ?? 0);
    return gift.gt(stored) ? 'ht' : 'ttc';
  }
  const fee = feeFacts({
    treatmentFeePaidAt: order.treatmentFeePaidAt,
    treatmentFeePaymentStatus: order.treatmentFeePaymentStatus,
    treatmentFeeRejectedAt: null,
  });
  if (fee.paid || fee.awaiting) {
    return hasChargeSnapshot(order) ? 'ht' : 'ttc';
  }
  return 'ht';
}

/** The order facts supplementalChargeOf reads (relations may be absent). */
export interface SupplementalChargeFacts {
  orderType: OrderType;
  status: OrderStatus;
  treatmentFeePaidAt: Date | null;
  treatmentFeePaymentStatus: PaymentRecordStatus | null;
  treatmentFeeRejectedAt?: Date | null;
  supplementalRequest?: {
    reviewStatus: SupplementalReviewStatus;
    coverageStatus: SupplementalCoverageStatus;
    chargeHt: Prisma.Decimal | null;
  } | null;
  quotation?: { status: QuotationStatus; deletedAt: Date | null } | null;
}

/**
 * The charge of a supplemental child (C3): its status and HT price. null
 * on an initial case, on a child that carries no charge (not approved as
 * chargeable) and on an abandoned unpaid child (chargeStatusOf). A
 * fixture or reader without the relations reads as "no request".
 */
export function supplementalChargeOf(
  order: SupplementalChargeFacts,
): OrderSupplementalChargeDto | null {
  if (order.orderType === OrderType.initial) return null;
  const request = order.supplementalRequest ?? null;
  const status = chargeStatusOf(
    order,
    feeFacts({
      treatmentFeePaidAt: order.treatmentFeePaidAt,
      treatmentFeePaymentStatus: order.treatmentFeePaymentStatus,
      treatmentFeeRejectedAt: order.treatmentFeeRejectedAt ?? null,
    }),
    request,
    hasLiveQuote(order.quotation ?? null),
  );
  if (!status) return null;
  return { status, ht: decimalOrNull(request?.chargeHt) };
}

/** The C3 fields of an order: the TVA snapshot and how its amounts read. */
export function mapChargeBasis(
  order: CbctBasisFacts &
    SupplementalChargeFacts & {
      treatmentFeeCbctHt?: Prisma.Decimal | null;
    },
): Pick<
  OrderResponseDto,
  | 'treatmentFeeTvaRate'
  | 'treatmentFeeHt'
  | 'treatmentFeeCbctHt'
  | 'feeBasis'
  | 'cbctBasis'
  | 'supplementalCharge'
> {
  return {
    treatmentFeeTvaRate: decimalOrNull(order.treatmentFeeTvaRate),
    treatmentFeeHt: decimalOrNull(order.treatmentFeeHt),
    treatmentFeeCbctHt: decimalOrNull(order.treatmentFeeCbctHt),
    feeBasis: feeBasisOf(order),
    cbctBasis: cbctBasisOf(order),
    supplementalCharge: supplementalChargeOf(order),
  };
}

/**
 * The welcome gift frozen on the order at submit (null when not applied).
 * Decimal → Number at the DTO boundary like the other money fields; the
 * total is summed as Decimal so it never drifts (0.1 + 0.2).
 */
export function mapWelcomeGift(order: {
  welcomeGiftAppliedAt: Date | null;
  welcomeGiftTreatmentFee: Prisma.Decimal | null;
  welcomeGiftCbctFee: Prisma.Decimal | null;
  welcomeGiftCurrency: string | null;
  welcomeGiftFirstCase: boolean;
}): OrderWelcomeGiftDto | null {
  if (!order.welcomeGiftAppliedAt) return null;
  const treatmentFee = new Prisma.Decimal(order.welcomeGiftTreatmentFee ?? 0);
  const cbctFee = new Prisma.Decimal(order.welcomeGiftCbctFee ?? 0);
  return {
    appliedAt: order.welcomeGiftAppliedAt,
    treatmentFee: treatmentFee.toNumber(),
    cbctFee: cbctFee.toNumber(),
    total: treatmentFee.add(cbctFee).toNumber(),
    currency: order.welcomeGiftCurrency || 'TND',
    firstCase: order.welcomeGiftFirstCase,
  };
}

export function mapOrderFileToDto(file: OrderFile): OrderFileResponseDto {
  return {
    id: file.id,
    category: file.category,
    originalName: file.originalName,
    fileName: file.fileName,
    relativePath: file.relativePath,
    mimeType: file.mimeType,
    size: file.size,
    createdAt: file.createdAt,
    generatedName: file.generatedName ?? undefined,
    orderIndex: file.orderIndex,
    width: file.width ?? undefined,
    height: file.height ?? undefined,
    processingStatus: file.processingStatus ?? undefined,
    variants: sanitizeVariantsForApi(file.variants),
    // zip/stl descriptors are safe by construction (counts, names,
    // bbox — never disk paths).
    mediaMetadata:
      (file.mediaMetadata as Record<string, unknown> | null) ?? undefined,
  };
}

/**
 * Strip disk paths from the variants JSON before it crosses the API:
 * clients address variants by NAME (`?variant=thumb`), never by path.
 */
function sanitizeVariantsForApi(
  variants: Prisma.JsonValue | null,
):
  | Record<
      string,
      { width?: number; height?: number; sizeBytes?: number; format?: string }
    >
  | undefined {
  if (!variants || typeof variants !== 'object' || Array.isArray(variants)) {
    return undefined;
  }
  const out: Record<
    string,
    { width?: number; height?: number; sizeBytes?: number; format?: string }
  > = {};
  for (const [name, raw] of Object.entries(variants)) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const v = raw as Partial<MediaVariantInfo>;
    out[name] = {
      width: typeof v.width === 'number' ? v.width : undefined,
      height: typeof v.height === 'number' ? v.height : undefined,
      sizeBytes: typeof v.sizeBytes === 'number' ? v.sizeBytes : undefined,
      format: typeof v.format === 'string' ? v.format : undefined,
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}
