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
import type { EventEmitter2 } from '@nestjs/event-emitter';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderAuditService } from './order-audit.service';
import type { OrderService } from './order.service';

jest.mock('./order-storage', () => ({
  purgeStoredMedia: jest.fn(),
  removeFileFromDisk: jest.fn(),
  purgeOrderDirectory: jest.fn(),
}));

import {
  orderChargeView,
  TreatmentFeeService,
  type ChargeViewOrder,
  type ChargeViewSettings,
} from './treatment-fee.service';

/**
 * GET orders/:id/treatment-fee/due (C2): the charge view of an order, its
 * status precedence (waived, paid, awaiting, none, quoted, needs_amount,
 * refused, payable), the live cash figures the client sends back as
 * expectedCash, and the stored figures of a settled or declared fee.
 */

const d = (value: string | number) => new Prisma.Decimal(value);
const PAID_AT = new Date('2026-12-04T09:00:00.000Z');
const DECLARED_AT = new Date('2026-12-03T10:00:00.000Z');
const REFUSED_AT = new Date('2026-12-03T15:00:00.000Z');

/** The company settings: 300 HT fee, TVA 19 %, retenue 1 %, stamp 1. */
const settings = (
  over: Partial<ChargeViewSettings> = {},
): ChargeViewSettings => ({
  withholdingRate: d('1'),
  stampDuty: d('1'),
  withholdingEnabled: true,
  withholdingThreshold: null,
  defaultTreatmentFee: d('300'),
  defaultTvaRate: d('19.000'),
  defaultCurrency: 'TND',
  ...over,
});

/** An initial case in treatment, nothing paid or declared, CBCT 50 HT. */
const order = (over: Partial<ChargeViewOrder> = {}): ChargeViewOrder => ({
  id: 'o-1',
  orderType: OrderType.initial,
  status: OrderStatus.submitted,
  cbctFeeAmount: d('50.000'),
  welcomeGiftAppliedAt: null,
  welcomeGiftTreatmentFee: null,
  welcomeGiftCbctFee: null,
  welcomeGiftCurrency: null,
  treatmentFeePaidAt: null,
  treatmentFeePaymentStatus: null,
  treatmentFeePaymentMethod: null,
  treatmentFeeAmount: null,
  treatmentFeeWithholdingRate: null,
  treatmentFeeWithholdingAmount: null,
  treatmentFeeStampAmount: null,
  treatmentFeeDeclaredAt: null,
  treatmentFeeRejectedAt: null,
  treatmentFeeRejectionReason: null,
  treatmentFeeTvaRate: null,
  treatmentFeeHt: null,
  treatmentFeeCbctHt: null,
  supplementalRequest: null,
  quotation: null,
  ...over,
});

/** An approved, chargeable child (replacement) priced 120 HT. */
const child = (over: Partial<ChargeViewOrder> = {}): ChargeViewOrder =>
  order({
    id: 'o-child',
    orderType: OrderType.replacement,
    status: OrderStatus.under_review,
    cbctFeeAmount: null,
    supplementalRequest: {
      reviewStatus: SupplementalReviewStatus.approved,
      coverageStatus: SupplementalCoverageStatus.chargeable,
      chargeHt: d('120.000'),
      chargeNote: 'Remplacement de la gouttière 12',
    },
    ...over,
  });

/** The fee 300 + CBCT 50 HT at 19 %, as a JSON line list. */
const INITIAL_LINES = [
  { code: 'treatment_fee', ht: 300, tva: 57, ttc: 357 },
  { code: 'cbct', ht: 50, tva: 9.5, ttc: 59.5 },
];

describe('orderChargeView (C2): live figures', () => {
  it('payable: the lines, HT, TVA, due, stamp and both cash figures', () => {
    expect(orderChargeView(order(), settings())).toEqual({
      orderId: 'o-1',
      orderType: OrderType.initial,
      kind: 'treatment_fee',
      status: 'payable',
      basis: 'ht',
      currency: 'TND',
      tvaRate: 19,
      lines: INITIAL_LINES,
      ht: 350,
      tva: 66.5,
      due: 416.5,
      stamp: 1,
      cash: {
        withoutWithholding: 417.5,
        withWithholding: 413.335,
        withholdingRate: 1,
        withholdingAmount: 4.165,
        withholdingAllowed: true,
        withholdingThreshold: null,
      },
      stored: null,
      declared: null,
      chargeNote: null,
    });
  });

  it('the retenue switched off: only the cash without it', () => {
    const view = orderChargeView(
      order(),
      settings({ withholdingEnabled: false }),
    );
    expect(view.cash).toEqual({
      withoutWithholding: 417.5,
      withWithholding: null,
      withholdingRate: 1,
      withholdingAmount: null,
      withholdingAllowed: false,
      withholdingThreshold: null,
    });
  });

  it('a due below the retenue threshold: not allowed, the threshold given', () => {
    const view = orderChargeView(
      order(),
      settings({ withholdingThreshold: d('1000') }),
    );
    expect(view.cash).toMatchObject({
      withWithholding: null,
      withholdingAllowed: false,
      withholdingThreshold: 1000,
    });
  });

  it('a due at or above the threshold: the retenue is allowed', () => {
    const view = orderChargeView(
      order(),
      settings({ withholdingThreshold: d('416.5') }),
    );
    expect(view.cash).toMatchObject({
      withWithholding: 413.335,
      withholdingAllowed: true,
      withholdingThreshold: 416.5,
    });
  });

  it('no CBCT: the fee line alone', () => {
    const view = orderChargeView(order({ cbctFeeAmount: null }), settings());
    expect(view.lines).toEqual([INITIAL_LINES[0]]);
    expect(view.due).toBe(357);
  });

  it('a payable child: one supplemental line, its request note', () => {
    const view = orderChargeView(child(), settings());
    expect(view).toMatchObject({
      orderType: OrderType.replacement,
      kind: 'supplemental_charge',
      status: 'payable',
      basis: 'ht',
      tvaRate: 19,
      lines: [{ code: 'supplemental', ht: 120, tva: 22.8, ttc: 142.8 }],
      ht: 120,
      tva: 22.8,
      due: 142.8,
      stamp: 1,
      chargeNote: 'Remplacement de la gouttière 12',
    });
    expect(view.cash).toMatchObject({ withoutWithholding: 143.8 });
  });

  it('refused: live figures, the refused declaration beside them', () => {
    const view = orderChargeView(
      order({
        treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeAmount: d('351.000'),
        treatmentFeeStampAmount: d('1.000'),
        treatmentFeeDeclaredAt: DECLARED_AT,
        treatmentFeeRejectedAt: REFUSED_AT,
        treatmentFeeRejectionReason: 'Reçu illisible',
      }),
      settings(),
    );
    expect(view).toMatchObject({
      status: 'refused',
      basis: 'ht',
      due: 416.5,
      stored: null,
      declared: {
        cash: 351,
        stamp: 1,
        withholding: 0,
        settled: 350,
        // Declared while prices were TTC (no snapshot).
        basis: 'ttc',
        declaredAt: DECLARED_AT,
        rejectionReason: 'Reçu illisible',
      },
    });
    expect(view.cash).toMatchObject({ withoutWithholding: 417.5 });
  });

  it('a refused declaration with a snapshot is declared HT', () => {
    const view = orderChargeView(
      order({
        treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
        treatmentFeeAmount: d('417.500'),
        treatmentFeeStampAmount: d('1.000'),
        treatmentFeeRejectedAt: REFUSED_AT,
        treatmentFeeTvaRate: d('19.000'),
        treatmentFeeHt: d('300.000'),
        treatmentFeeCbctHt: d('50.000'),
      }),
      settings(),
    );
    expect(view.declared).toMatchObject({ basis: 'ht', settled: 416.5 });
  });
});

describe('orderChargeView (C2): stored figures', () => {
  it('paid with a snapshot: the stored split, the retenue applied', () => {
    const view = orderChargeView(
      order({
        treatmentFeePaidAt: PAID_AT,
        treatmentFeePaymentMethod: PaymentMethod.cash,
        treatmentFeePaymentStatus: PaymentRecordStatus.success,
        treatmentFeeAmount: d('413.335'),
        treatmentFeeWithholdingRate: d('1'),
        treatmentFeeWithholdingAmount: d('4.165'),
        treatmentFeeStampAmount: d('1.000'),
        treatmentFeeTvaRate: d('19.000'),
        treatmentFeeHt: d('300.000'),
        treatmentFeeCbctHt: d('50.000'),
      }),
      // The settings changed since: the stored figures stand.
      settings({ defaultTvaRate: d('20.000'), stampDuty: d('2') }),
    );
    expect(view).toEqual({
      orderId: 'o-1',
      orderType: OrderType.initial,
      kind: 'treatment_fee',
      status: 'paid',
      basis: 'ht',
      currency: 'TND',
      tvaRate: 19,
      lines: INITIAL_LINES,
      ht: 350,
      tva: 66.5,
      due: 416.5,
      stamp: 1,
      cash: null,
      stored: {
        cash: 413.335,
        withholding: 4.165,
        stamp: 1,
        settled: 416.5,
        applyWithholding: true,
        method: PaymentMethod.cash,
        paidAt: PAID_AT,
        declaredAt: null,
      },
      declared: null,
      chargeNote: null,
    });
  });

  it('paid without a snapshot (legacy TTC): no split, basis ttc', () => {
    const view = orderChargeView(
      order({
        treatmentFeePaidAt: PAID_AT,
        treatmentFeePaymentMethod: PaymentMethod.cheque,
        treatmentFeePaymentStatus: PaymentRecordStatus.success,
        treatmentFeeAmount: d('351.000'),
        treatmentFeeStampAmount: d('1.000'),
      }),
      settings(),
    );
    expect(view).toMatchObject({
      status: 'paid',
      basis: 'ttc',
      tvaRate: null,
      lines: [],
      ht: null,
      tva: null,
      due: 350,
      stamp: 1,
      cash: null,
      stored: {
        cash: 351,
        settled: 350,
        applyWithholding: false,
        method: PaymentMethod.cheque,
      },
    });
  });

  it('awaiting with a snapshot: the declared split and instant', () => {
    const view = orderChargeView(
      order({
        treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
        treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
        treatmentFeeAmount: d('417.500'),
        treatmentFeeStampAmount: d('1.000'),
        treatmentFeeDeclaredAt: DECLARED_AT,
        treatmentFeeTvaRate: d('19.000'),
        treatmentFeeHt: d('300.000'),
        treatmentFeeCbctHt: d('50.000'),
      }),
      settings({ defaultTvaRate: d('20.000') }),
    );
    expect(view).toMatchObject({
      status: 'awaiting',
      basis: 'ht',
      tvaRate: 19,
      due: 416.5,
      cash: null,
      stored: {
        cash: 417.5,
        settled: 416.5,
        applyWithholding: false,
        method: PaymentMethod.bank_transfer,
        paidAt: null,
        declaredAt: DECLARED_AT,
      },
    });
  });

  it('a paid child stays paid once abandoned (money wins)', () => {
    const view = orderChargeView(
      child({
        status: OrderStatus.canceled,
        treatmentFeePaidAt: PAID_AT,
        treatmentFeePaymentMethod: PaymentMethod.cash,
        treatmentFeePaymentStatus: PaymentRecordStatus.success,
        treatmentFeeAmount: d('143.800'),
        treatmentFeeStampAmount: d('1.000'),
        treatmentFeeTvaRate: d('19.000'),
        treatmentFeeHt: d('120.000'),
      }),
      settings(),
    );
    expect(view).toMatchObject({
      status: 'paid',
      kind: 'supplemental_charge',
      lines: [{ code: 'supplemental', ht: 120, tva: 22.8, ttc: 142.8 }],
      due: 142.8,
    });
  });
});

describe('orderChargeView (C2): nothing to pay', () => {
  it('waived: the welcome gift, TTC, its own currency', () => {
    const view = orderChargeView(
      order({
        welcomeGiftAppliedAt: new Date('2026-12-01T00:00:00.000Z'),
        welcomeGiftTreatmentFee: d('350.000'),
        welcomeGiftCbctFee: d('59.500'),
        welcomeGiftCurrency: 'TND',
      }),
      settings(),
    );
    expect(view).toMatchObject({
      status: 'waived',
      basis: 'ttc',
      currency: 'TND',
      due: 409.5,
      lines: [],
      cash: null,
      stored: null,
    });
  });

  it.each([
    ['a draft', order({ status: OrderStatus.draft })],
    [
      'an initial case with a zero fee and no CBCT',
      order({ cbctFeeAmount: null }),
      settings({ defaultTreatmentFee: d('0') }),
    ],
    [
      'a child covered by the lab (included)',
      child({
        supplementalRequest: {
          reviewStatus: SupplementalReviewStatus.approved,
          coverageStatus: SupplementalCoverageStatus.included,
          chargeHt: null,
        },
      }),
    ],
    [
      'a child not approved yet',
      child({
        supplementalRequest: {
          reviewStatus: SupplementalReviewStatus.pending,
          coverageStatus: SupplementalCoverageStatus.chargeable,
          chargeHt: d('120'),
        },
      }),
    ],
    ['an abandoned unpaid child', child({ status: OrderStatus.canceled })],
    ['a warranty child', child({ orderType: OrderType.warranty })],
  ])('none: %s', (_label, o, s = settings()) => {
    const view = orderChargeView(o, s);
    expect(view).toMatchObject({
      status: 'none',
      basis: null,
      due: null,
      cash: null,
      stored: null,
      declared: null,
    });
  });

  it('quoted: a child with a live quote is paid through it', () => {
    const view = orderChargeView(
      child({
        quotation: { status: QuotationStatus.sent, deletedAt: null },
      }),
      settings(),
    );
    expect(view).toMatchObject({
      status: 'quoted',
      tvaRate: 19,
      due: null,
      cash: null,
    });
  });

  it('a canceled quote no longer bills: the child is payable again', () => {
    const view = orderChargeView(
      child({
        quotation: { status: QuotationStatus.canceled, deletedAt: null },
      }),
      settings(),
    );
    expect(view.status).toBe('payable');
  });

  it('needs_amount: a chargeable child without its price', () => {
    const view = orderChargeView(
      child({
        supplementalRequest: {
          reviewStatus: SupplementalReviewStatus.approved,
          coverageStatus: SupplementalCoverageStatus.chargeable,
          chargeHt: null,
          chargeNote: null,
        },
      }),
      settings(),
    );
    expect(view).toMatchObject({
      status: 'needs_amount',
      tvaRate: 19,
      due: null,
      cash: null,
    });
  });
});

describe('TreatmentFeeService.getDue', () => {
  function makeService(current: ChargeViewOrder) {
    const prisma = {
      companyBillingSettings: {
        findFirst: jest.fn().mockResolvedValue({
          defaultTreatmentFee: d('300.000'),
          defaultTvaRate: 19,
          defaultCurrency: 'TND',
          withholdingRate: d('1'),
          stampDuty: d('1'),
          withholdingEnabled: true,
          withholdingThreshold: null,
        }),
      },
    };
    const orders = {
      findAccessibleOrder: jest.fn().mockResolvedValue(current),
    };
    const service = new TreatmentFeeService(
      prisma as unknown as PrismaService,
      orders as unknown as OrderService,
      { emit: jest.fn() } as unknown as EventEmitter2,
      { entry: jest.fn() } as unknown as OrderAuditService,
    );
    return { service, orders, prisma };
  }

  it.each([
    { userId: 'u-doc', role: UserRole.dentist },
    { userId: 'u-admin', role: UserRole.admin },
    { userId: 'u-root', role: UserRole.super_admin },
  ])('$role reads the view of an order it may see', async (caller) => {
    const { service, orders } = makeService(order());
    const view = await service.getDue('o-1', caller);
    expect(orders.findAccessibleOrder).toHaveBeenCalledWith('o-1', caller);
    expect(view).toMatchObject({ status: 'payable', due: 416.5 });
  });

  it.each([UserRole.designer, UserRole.technician])(
    '%s: 404, nothing read',
    async (role) => {
      const { service, orders, prisma } = makeService(order());
      await expect(
        service.getDue('o-1', { userId: 'u-x', role }),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(orders.findAccessibleOrder).not.toHaveBeenCalled();
      expect(prisma.companyBillingSettings.findFirst).not.toHaveBeenCalled();
    },
  );
});
