import {
  OrderStatus,
  OrderType,
  Prisma,
  QuotationStatus,
  SupplementalCoverageStatus,
} from '@prisma/client';
import {
  admin,
  AWAITING_CHARGE,
  chargedRequest,
  childRow,
  designer,
  doctor,
  otherDoctor,
  PAID_CHARGE,
  REFUSED_CHARGE,
} from './fake-db.helper-spec';
import { chargeView, toSupplementalView } from './supplemental-order.mapper';
import type { LoadedChild } from './supplemental-order.repository';
import type { SupplementalChargeContext } from './supplemental.types';

const ctx: SupplementalChargeContext = {
  tvaRate: 19,
  stamp: new Prisma.Decimal(1),
  currency: 'TND',
};

/** An approved chargeable replacement priced `ht` HT, with `order` columns. */
const charged = (
  ht: number | null,
  order: Record<string, unknown> = {},
): LoadedChild =>
  childRow(
    {
      orderType: OrderType.replacement,
      status: OrderStatus.under_review,
      ...order,
    },
    chargedRequest(ht),
  ) as unknown as LoadedChild;

describe('chargeView (C4)', () => {
  it('is null for a request that carries no charge (an included refinement)', () => {
    const child = childRow(
      {},
      { coverageStatus: SupplementalCoverageStatus.included },
    ) as unknown as LoadedChild;
    expect(chargeView(child, ctx)).toBeNull();
  });

  it('is null for an abandoned unpaid child', () => {
    expect(
      chargeView(charged(120, { status: OrderStatus.canceled }), ctx),
    ).toBeNull();
  });

  it('shows no figures while the price is not set (needs_amount)', () => {
    expect(chargeView(charged(null), ctx)).toEqual({
      status: 'needs_amount',
      ht: null,
      tvaRate: 19,
      tva: null,
      ttc: null,
      currency: 'TND',
      stamp: 1,
      withholding: null,
      cash: null,
      paidAt: null,
      rejectionReason: null,
    });
  });

  it('prices a payable charge live: 120 HT + 19 % = 142.8 TTC, the live stamp', () => {
    expect(chargeView(charged(120), ctx)).toEqual({
      status: 'payable',
      ht: 120,
      tvaRate: 19,
      tva: 22.8,
      ttc: 142.8,
      currency: 'TND',
      stamp: 1,
      withholding: null,
      cash: null,
      paidAt: null,
      rejectionReason: null,
    });
  });

  it('follows the company rate of the context (7 %)', () => {
    expect(chargeView(charged(120), { ...ctx, tvaRate: 7 })).toMatchObject({
      tvaRate: 7,
      tva: 8.4,
      ttc: 128.4,
    });
  });

  it('prices a refused charge live and gives the reason', () => {
    expect(chargeView(charged(150, REFUSED_CHARGE), ctx)).toMatchObject({
      status: 'refused',
      ht: 150,
      tva: 28.5,
      ttc: 178.5,
      stamp: 1,
      rejectionReason: 'Montant incorrect',
    });
  });

  it('reads a paid charge from its snapshot and stored columns, not the live price', () => {
    // Re-priced to 200 after the payment: the view keeps what was paid.
    const child = charged(200, PAID_CHARGE);
    expect(chargeView(child, { ...ctx, tvaRate: 7 })).toEqual({
      status: 'paid',
      ht: 120,
      tvaRate: 19,
      tva: 22.8,
      ttc: 142.8,
      currency: 'TND',
      stamp: 1,
      withholding: 0,
      cash: 143.8,
      paidAt: PAID_CHARGE.treatmentFeePaidAt,
      rejectionReason: null,
    });
  });

  it('reads a declaration awaiting the admin the same way, not yet paid', () => {
    expect(chargeView(charged(120, AWAITING_CHARGE), ctx)).toMatchObject({
      status: 'awaiting',
      ht: 120,
      ttc: 142.8,
      cash: 143.8,
      paidAt: null,
    });
  });

  it('keeps a paid charge with no snapshot (legacy): no HT split, the settled TTC', () => {
    const child = charged(120, {
      ...PAID_CHARGE,
      treatmentFeeTvaRate: null,
      treatmentFeeHt: null,
    });
    expect(chargeView(child, ctx)).toMatchObject({
      status: 'paid',
      ht: null,
      tvaRate: null,
      tva: null,
      ttc: 142.8,
    });
  });

  it('still shows a paid child that was canceled afterwards', () => {
    expect(
      chargeView(
        charged(120, { ...PAID_CHARGE, status: OrderStatus.canceled }),
        ctx,
      ),
    ).toMatchObject({ status: 'paid', ttc: 142.8 });
  });

  it('shows no figures while a live quote bills the child', () => {
    expect(
      chargeView(
        charged(120, {
          quotation: { status: QuotationStatus.sent, deletedAt: null },
        }),
        ctx,
      ),
    ).toMatchObject({ status: 'quoted', ht: null, ttc: null });
  });
});

describe('toSupplementalView — the charge of a request', () => {
  it('sends chargeHt as a number, never a Decimal string', () => {
    const view = toSupplementalView(charged(99.999), doctor, ctx);
    expect(view.request.chargeHt).toBe(99.999);
    expect(typeof view.request.chargeHt).toBe('number');
    expect(view.request.charge).toMatchObject({
      status: 'payable',
      ht: 99.999,
    });
  });

  it('sends null for no price', () => {
    const view = toSupplementalView(charged(null), doctor, ctx);
    expect(view.request.chargeHt).toBeNull();
    expect(view.request.charge).toMatchObject({ status: 'needs_amount' });
  });

  it.each<[string, LoadedChild, boolean]>([
    ['needs_amount', charged(null), true],
    ['payable', charged(120), true],
    ['refused', charged(120, REFUSED_CHARGE), true],
    ['awaiting', charged(120, AWAITING_CHARGE), false],
    ['paid', charged(120, PAID_CHARGE), false],
    [
      'quoted',
      charged(120, {
        quotation: { status: QuotationStatus.approved, deletedAt: null },
      }),
      false,
    ],
  ])('lets an admin set the price of a %s charge', (_label, child, can) => {
    expect(toSupplementalView(child, admin, ctx).permissions.canSetCharge).toBe(
      can,
    );
    expect(
      toSupplementalView(child, doctor, ctx).permissions.canSetCharge,
    ).toBe(false);
  });

  it.each<[string, LoadedChild, boolean]>([
    ['needs_amount', charged(null), false],
    ['payable', charged(120), true],
    ['refused', charged(120, REFUSED_CHARGE), true],
    ['awaiting', charged(120, AWAITING_CHARGE), false],
    ['paid', charged(120, PAID_CHARGE), false],
  ])('lets the owning dentist pay a %s charge', (_label, child, can) => {
    expect(
      toSupplementalView(child, doctor, ctx).permissions.canPayCharge,
    ).toBe(can);
    expect(toSupplementalView(child, admin, ctx).permissions.canPayCharge).toBe(
      can,
    );
  });

  it.each([otherDoctor, designer])('never lets %j pay or price', (caller) => {
    const { permissions } = toSupplementalView(charged(120), caller, ctx);
    expect(permissions.canPayCharge).toBe(false);
    expect(permissions.canSetCharge).toBe(false);
  });

  it('gives no charge permission on an included request', () => {
    const child = childRow() as unknown as LoadedChild;
    const { permissions, request } = toSupplementalView(child, admin, ctx);
    expect(request.charge).toBeNull();
    expect(permissions).toMatchObject({
      canSetCharge: false,
      canPayCharge: false,
    });
  });
});
