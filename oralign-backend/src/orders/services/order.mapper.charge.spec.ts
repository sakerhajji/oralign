import {
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentRecordStatus,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
  UserRole,
} from '@prisma/client';
import type { Caller } from '../../common/access/caller';
import {
  cbctBasisOf,
  feeBasisOf,
  mapChargeBasis,
  mapOrderToDto,
  orderInclude,
  supplementalChargeOf,
  type OrderWithRelations,
} from './order.mapper';

/**
 * The order DTO's charge fields (C3, D14): the TVA snapshot, how the fee
 * and the CBCT amounts read (feeBasis, cbctBasis), and a child's charge
 * (supplementalCharge: status + HT).
 */

const d = (value: string) => new Prisma.Decimal(value);
const AT = new Date('2026-12-04T09:00:00.000Z');

const unpaid = {
  treatmentFeeAmount: null,
  treatmentFeeTvaRate: null,
  treatmentFeeHt: null,
  treatmentFeeCbctHt: null,
  treatmentFeePaidAt: null,
  treatmentFeePaymentStatus: null,
  treatmentFeeRejectedAt: null,
  cbctFeeAmount: d('50.000'),
  welcomeGiftAppliedAt: null,
  welcomeGiftCbctFee: null,
};
const snapshot = {
  treatmentFeeTvaRate: d('19.000'),
  treatmentFeeHt: d('300.000'),
  treatmentFeeCbctHt: d('50.000'),
};
const paid = {
  treatmentFeeAmount: d('417.500'),
  treatmentFeePaidAt: AT,
  treatmentFeePaymentStatus: PaymentRecordStatus.success,
};
const awaiting = {
  treatmentFeeAmount: d('417.500'),
  treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
};

describe('feeBasisOf (D14)', () => {
  it('nothing paid or declared: null', () => {
    expect(feeBasisOf(unpaid)).toBeNull();
  });

  it('a snapshot: ht', () => {
    expect(feeBasisOf({ ...unpaid, ...paid, ...snapshot })).toBe('ht');
  });

  it('amounts without a snapshot (legacy): ttc', () => {
    expect(feeBasisOf({ ...unpaid, ...paid })).toBe('ttc');
  });

  it('a rate without its HT is not a snapshot: ttc', () => {
    expect(
      feeBasisOf({ ...unpaid, ...paid, treatmentFeeTvaRate: d('19.000') }),
    ).toBe('ttc');
  });
});

describe('cbctBasisOf (D14)', () => {
  it.each([
    ['unpaid: the HT price the payment adds TVA to', unpaid, 'ht'],
    ['paid with a snapshot', { ...unpaid, ...paid, ...snapshot }, 'ht'],
    ['paid before the switch (legacy)', { ...unpaid, ...paid }, 'ttc'],
    ['awaiting with a snapshot', { ...unpaid, ...awaiting, ...snapshot }, 'ht'],
    ['awaiting, legacy', { ...unpaid, ...awaiting }, 'ttc'],
    [
      'refused: priced live again, HT',
      {
        ...unpaid,
        treatmentFeeAmount: d('351.000'),
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeRejectedAt: AT,
      },
      'ht',
    ],
    [
      'a gift whose waiver (TTC) is above the stored CBCT: stored HT',
      {
        ...unpaid,
        welcomeGiftAppliedAt: AT,
        welcomeGiftCbctFee: d('59.500'),
      },
      'ht',
    ],
    [
      'a gift whose waiver equals the stored CBCT: stored TTC (legacy)',
      {
        ...unpaid,
        cbctFeeAmount: d('59.500'),
        welcomeGiftAppliedAt: AT,
        welcomeGiftCbctFee: d('59.500'),
      },
      'ttc',
    ],
    [
      'a gift without CBCT',
      {
        ...unpaid,
        cbctFeeAmount: null,
        welcomeGiftAppliedAt: AT,
        welcomeGiftCbctFee: null,
      },
      'ttc',
    ],
  ] as const)('%s: %s', (_label, facts, basis) => {
    expect(cbctBasisOf(facts)).toBe(basis);
  });
});

describe('supplementalChargeOf (C3)', () => {
  const chargeable = {
    reviewStatus: SupplementalReviewStatus.approved,
    coverageStatus: SupplementalCoverageStatus.chargeable,
    chargeHt: d('120.000'),
  };
  const child = (over: Record<string, unknown> = {}) => ({
    orderType: OrderType.replacement,
    status: OrderStatus.under_review,
    treatmentFeePaidAt: null,
    treatmentFeePaymentStatus: null,
    treatmentFeeRejectedAt: null,
    supplementalRequest: chargeable,
    quotation: null,
    ...over,
  });

  it('an initial case: null', () => {
    expect(
      supplementalChargeOf(child({ orderType: OrderType.initial })),
    ).toBeNull();
  });

  it('payable: its status and HT price', () => {
    expect(supplementalChargeOf(child())).toEqual({
      status: 'payable',
      ht: 120,
    });
  });

  it.each([
    ['paid', { treatmentFeePaidAt: AT, treatmentFeePaymentStatus: 'success' }],
    [
      'awaiting',
      { treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation },
    ],
    [
      'refused',
      {
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeRejectedAt: AT,
      },
    ],
    [
      'quoted',
      { quotation: { status: QuotationStatus.approved, deletedAt: null } },
    ],
    [
      'needs_amount',
      { supplementalRequest: { ...chargeable, chargeHt: null } },
    ],
  ])('%s', (status, over) => {
    expect(supplementalChargeOf(child(over))?.status).toBe(status);
  });

  it('an abandoned unpaid child: null', () => {
    expect(
      supplementalChargeOf(child({ status: OrderStatus.canceled })),
    ).toBeNull();
  });

  it('an abandoned child already paid: still paid', () => {
    expect(
      supplementalChargeOf(
        child({
          status: OrderStatus.canceled,
          treatmentFeePaidAt: AT,
          treatmentFeePaymentStatus: PaymentRecordStatus.success,
        }),
      ),
    ).toEqual({ status: 'paid', ht: 120 });
  });

  it.each([
    [
      'covered by the lab',
      { ...chargeable, coverageStatus: SupplementalCoverageStatus.included },
    ],
    [
      'not approved yet',
      { ...chargeable, reviewStatus: SupplementalReviewStatus.pending },
    ],
    ['no request read (partial fixture)', null],
  ])('a child that carries no charge (%s): null', (_label, request) => {
    expect(
      supplementalChargeOf(child({ supplementalRequest: request })),
    ).toBeNull();
  });

  it('a reader without the relations reads as no request: null', () => {
    const { supplementalRequest: _r, quotation: _q, ...bare } = child();
    expect(supplementalChargeOf(bare)).toBeNull();
  });
});

describe('mapChargeBasis + mapOrderToDto', () => {
  it('the snapshot as 3-decimal numbers, the bases, no child charge on an initial case', () => {
    expect(
      mapChargeBasis({
        ...unpaid,
        ...paid,
        ...snapshot,
        treatmentFeeTvaRate: d('7.125'),
        orderType: OrderType.initial,
        status: OrderStatus.shipped,
      }),
    ).toEqual({
      treatmentFeeTvaRate: 7.125,
      treatmentFeeHt: 300,
      treatmentFeeCbctHt: 50,
      feeBasis: 'ht',
      cbctBasis: 'ht',
      supplementalCharge: null,
    });
  });

  it('the include reads the request charge, the quote state and the parent code', () => {
    expect(orderInclude).toMatchObject({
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
  });

  it('mapOrderToDto carries the C3 fields', () => {
    const admin: Caller = { userId: 'u-admin', role: UserRole.admin };
    const row = {
      id: 'o-child',
      orderCode: 'REP-1',
      doctorId: 'u-doc',
      patientId: 'pt-1',
      assignedDesignerId: null,
      status: OrderStatus.under_review,
      orderType: OrderType.replacement,
      parentOrderId: 'o-1',
      treatBothArch: true,
      useCbctWithScans: false,
      wantsManufacturing: true,
      materials: [],
      toothInstructions: [],
      files: [],
      doctor: null,
      patient: { id: 'pt-1', fullName: 'Ines' },
      createdAt: AT,
      updatedAt: AT,
      treatmentPlans: [],
      ...unpaid,
      cbctFeeAmount: null,
      treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
      treatmentFeeProofPath: null,
      treatmentFeeDeclaredAt: null,
      treatmentFeeReviewOpenedAt: null,
      treatmentFeeRejectionReason: null,
      treatmentFeeWithholdingThreshold: null,
      supplementalRequest: {
        reviewStatus: SupplementalReviewStatus.approved,
        coverageStatus: SupplementalCoverageStatus.chargeable,
        chargeHt: d('120.000'),
        chargeNote: null,
      },
      quotation: null,
    } as unknown as OrderWithRelations;
    expect(mapOrderToDto(row, admin)).toMatchObject({
      treatmentFeeTvaRate: null,
      treatmentFeeHt: null,
      treatmentFeeCbctHt: null,
      feeBasis: null,
      cbctBasis: 'ht',
      supplementalCharge: { status: 'payable', ht: 120 },
    });
  });
});
