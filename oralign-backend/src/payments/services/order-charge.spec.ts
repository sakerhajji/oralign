import { OrderType, Prisma } from '@prisma/client';
import { addTax, round3, type NumLike } from '../../common/billing/tax-split';
import {
  chargeLineJson,
  chargeSnapshot,
  hasChargeSnapshot,
  linesFromSnapshot,
  orderChargeDue,
  orderChargeFromSnapshot,
  orderChargeKind,
  orderSnapshotOfPayment,
  paymentSnapshot,
  snapshotRate,
  type ChargeLine,
  type OrderChargeDue,
} from './order-charge';
import { treatmentFeeDue } from './payment-rules';

const d = (value: string) => new Prisma.Decimal(value);
const fixed = (value: Prisma.Decimal | null) => value?.toFixed(3) ?? null;
const lineFigures = (lines: ChargeLine[]) =>
  lines.map((l) => ({
    code: l.code,
    ht: l.ht.toFixed(3),
    tva: l.tva.toFixed(3),
    ttc: l.ttc.toFixed(3),
  }));

const initial = (cbct: NumLike) => ({
  orderType: OrderType.initial,
  cbctFeeAmount: cbct,
  supplementalRequest: null,
});
const child = (
  chargeHt: NumLike,
  orderType: OrderType = OrderType.replacement,
) => ({
  orderType,
  cbctFeeAmount: null,
  supplementalRequest: { chargeHt },
});
const at = (fee: NumLike, rate: NumLike) => ({
  defaultTreatmentFee: fee,
  defaultTvaRate: rate,
});

/** Must be non-null in the test (a priced charge). */
function priced(due: OrderChargeDue | null): OrderChargeDue {
  if (!due) throw new Error('expected a priced charge');
  return due;
}

describe('orderChargeDue (HT, TVA per component)', () => {
  it('the owner example: 300 + 50 CBCT @ 19 -> 357 + 59.5 = 416.5', () => {
    const due = priced(orderChargeDue(initial(d('50')), at(d('300'), 19)));
    expect(due.kind).toBe('treatment_fee');
    expect(due.tvaRate).toBe(19);
    expect(lineFigures(due.lines)).toEqual([
      { code: 'treatment_fee', ht: '300.000', tva: '57.000', ttc: '357.000' },
      { code: 'cbct', ht: '50.000', tva: '9.500', ttc: '59.500' },
    ]);
    expect(fixed(due.ht)).toBe('350.000');
    expect(fixed(due.tva)).toBe('66.500');
    expect(fixed(due.due)).toBe('416.500');
  });

  it('fee 0 + CBCT 50: one CBCT line (the fee line is omitted)', () => {
    const due = priced(orderChargeDue(initial(d('50')), at(0, 19)));
    expect(lineFigures(due.lines)).toEqual([
      { code: 'cbct', ht: '50.000', tva: '9.500', ttc: '59.500' },
    ]);
    expect(fixed(due.due)).toBe('59.500');
  });

  it('no CBCT: the fee line alone; nothing at all: one fee line of 0', () => {
    expect(
      lineFigures(priced(orderChargeDue(initial(null), at('300', 19))).lines),
    ).toEqual([
      { code: 'treatment_fee', ht: '300.000', tva: '57.000', ttc: '357.000' },
    ]);
    const nothing = priced(orderChargeDue(initial(null), at(null, 19)));
    expect(nothing.lines).toHaveLength(1);
    expect(fixed(nothing.due)).toBe('0.000');
  });

  it('a child: one supplemental line on its price, 120 @ 19 -> 142.8', () => {
    const due = priced(orderChargeDue(child(d('120')), at(d('300'), 19)));
    expect(due.kind).toBe('supplemental_charge');
    expect(lineFigures(due.lines)).toEqual([
      { code: 'supplemental', ht: '120.000', tva: '22.800', ttc: '142.800' },
    ]);
    expect(fixed(due.due)).toBe('142.800');
  });

  it('a child ignores the fee setting and any CBCT snapshot', () => {
    const due = priced(
      orderChargeDue(
        {
          ...child(d('100'), OrderType.additional_aligners),
          cbctFeeAmount: 50,
        },
        at(d('300'), 19),
      ),
    );
    expect(due.lines.map((l) => l.code)).toEqual(['supplemental']);
    expect(fixed(due.due)).toBe('119.000');
  });

  it.each([
    ['no price', child(null)],
    ['no price (undefined)', child(undefined)],
    [
      'no request loaded',
      { orderType: OrderType.transfer_template, cbctFeeAmount: null },
    ],
    ['a null request', { ...child(null), supplementalRequest: null }],
  ])('a child with %s cannot be charged (null)', (_label, order) => {
    expect(orderChargeDue(order, at(d('300'), 19))).toBeNull();
  });

  it('a rate with 3 decimals is kept, each component taxed on its own (7.125)', () => {
    const due = priced(orderChargeDue(initial(d('50')), at(d('300'), 7.125)));
    expect(due.tvaRate).toBe(7.125);
    expect(lineFigures(due.lines)).toEqual([
      { code: 'treatment_fee', ht: '300.000', tva: '21.375', ttc: '321.375' },
      // 3.5625 half-up -> 3.563
      { code: 'cbct', ht: '50.000', tva: '3.563', ttc: '53.563' },
    ]);
    expect(fixed(due.due)).toBe('374.938');
  });

  it('never taxes the sum: 0.35 + 0.35 @ 19 -> 0.417 + 0.417 = 0.834', () => {
    expect(
      fixed(priced(orderChargeDue(initial('0.35'), at('0.35', 19))).due),
    ).toBe('0.834');
  });

  it('the rate is rounded to 3 decimals and clamped to 0..100', () => {
    expect(
      priced(orderChargeDue(initial(null), at(100, '7.1255'))).tvaRate,
    ).toBe(7.126);
    expect(priced(orderChargeDue(initial(null), at(100, 140))).tvaRate).toBe(
      100,
    );
    expect(priced(orderChargeDue(initial(null), at(100, -3))).tvaRate).toBe(0);
  });

  it('a negative input reads as 0', () => {
    const due = priced(orderChargeDue(initial('-5'), at('-1', 19)));
    expect(fixed(due.due)).toBe('0.000');
    expect(due.lines.map((l) => l.code)).toEqual(['treatment_fee']);
  });

  it('orderChargeKind tells the fee from a child charge', () => {
    expect(orderChargeKind(OrderType.initial)).toBe('treatment_fee');
    expect(orderChargeKind(OrderType.warranty)).toBe('supplemental_charge');
  });
});

describe('treatmentFeeDue (thin wrapper) equals the shipped results', () => {
  /** The formula shipped at bcf4907, kept here as the reference. */
  const shipped = (fee: NumLike, cbct: NumLike, rate: NumLike) =>
    round3(addTax(fee, rate).ttc.plus(addTax(cbct, rate).ttc));

  it.each<[NumLike, NumLike, NumLike]>([
    [d('300.000'), d('50.000'), 19],
    [d('300.000'), d('50.000'), 7],
    [d('0.35'), d('0.35'), 19],
    [d('300'), null, 19],
    [d('0.1'), d('0.2'), 0],
    [null, null, 19],
    [0, d('50'), 19],
    ['-10', d('50'), 19],
    [d('1690'), d('0.001'), '7.125'],
    [d('999999.999'), d('999.999'), 100],
  ])('fee %p, CBCT %p @ %p', (fee, cbct, rate) => {
    expect(treatmentFeeDue(fee, cbct, rate).toFixed(3)).toBe(
      shipped(fee, cbct, rate).toFixed(3),
    );
  });
});

describe('snapshots', () => {
  const fee = priced(orderChargeDue(initial(d('50')), at(d('300'), 19)));
  const cbctOnly = priced(orderChargeDue(initial(d('50')), at(0, 19)));
  const feeOnly = priced(orderChargeDue(initial(null), at(d('300'), 19)));
  const supplemental = priced(orderChargeDue(child(d('120')), at(0, 19)));

  const columns = (s: ReturnType<typeof chargeSnapshot>) => ({
    rate: s.treatmentFeeTvaRate.toFixed(3),
    ht: s.treatmentFeeHt.toFixed(3),
    cbct: fixed(s.treatmentFeeCbctHt),
  });

  it('chargeSnapshot: the rate, the fee (or charge) HT, the CBCT HT', () => {
    expect(columns(chargeSnapshot(fee))).toEqual({
      rate: '19.000',
      ht: '300.000',
      cbct: '50.000',
    });
    expect(columns(chargeSnapshot(cbctOnly))).toEqual({
      rate: '19.000',
      ht: '0.000',
      cbct: '50.000',
    });
    expect(columns(chargeSnapshot(feeOnly))).toEqual({
      rate: '19.000',
      ht: '300.000',
      cbct: null,
    });
    expect(columns(chargeSnapshot(supplemental))).toEqual({
      rate: '19.000',
      ht: '120.000',
      cbct: null,
    });
  });

  it('paymentSnapshot: the same values in the Payment columns', () => {
    const p = paymentSnapshot(fee);
    expect({
      tvaRate: p.tvaRate.toFixed(3),
      chargeHt: p.chargeHt.toFixed(3),
      cbctHt: fixed(p.cbctHt),
    }).toEqual({ tvaRate: '19.000', chargeHt: '300.000', cbctHt: '50.000' });
    expect(paymentSnapshot(supplemental).cbctHt).toBeNull();
  });

  it('a 3-decimal rate survives the snapshot (Decimal(6,3))', () => {
    const due = priced(orderChargeDue(initial(null), at(d('300'), 7.125)));
    expect(chargeSnapshot(due).treatmentFeeTvaRate.toFixed(3)).toBe('7.125');
  });

  it('settlement copies the Payment snapshot onto the order, nulls included', () => {
    expect(
      orderSnapshotOfPayment({ tvaRate: null, chargeHt: null, cbctHt: null }),
    ).toEqual({
      treatmentFeeTvaRate: null,
      treatmentFeeHt: null,
      treatmentFeeCbctHt: null,
    });
    const p = paymentSnapshot(fee);
    expect(orderSnapshotOfPayment(p)).toEqual({
      treatmentFeeTvaRate: p.tvaRate,
      treatmentFeeHt: p.chargeHt,
      treatmentFeeCbctHt: p.cbctHt,
    });
  });

  it.each([
    ['the fee + CBCT', OrderType.initial, fee],
    ['a CBCT-only fee', OrderType.initial, cbctOnly],
    ['a fee without CBCT', OrderType.initial, feeOnly],
    ['a child charge', OrderType.replacement, supplemental],
  ])('linesFromSnapshot round trip: %s', (_label, orderType, due) => {
    const stored = { orderType, ...chargeSnapshot(due) };
    expect(lineFigures(linesFromSnapshot(stored))).toEqual(
      lineFigures(due.lines),
    );
    const rebuilt = orderChargeFromSnapshot(stored);
    expect(rebuilt).not.toBeNull();
    expect(rebuilt?.kind).toBe(due.kind);
    expect(rebuilt?.tvaRate).toBe(due.tvaRate);
    expect(fixed(rebuilt?.due ?? null)).toBe(fixed(due.due));
    expect(fixed(rebuilt?.ht ?? null)).toBe(fixed(due.ht));
    expect(fixed(rebuilt?.tva ?? null)).toBe(fixed(due.tva));
  });

  it('round trip through the stored Decimal strings (7.125, odd millimes)', () => {
    const due = priced(
      orderChargeDue(initial('12.345'), at('987.654', '7.125')),
    );
    const s = chargeSnapshot(due);
    const stored = {
      orderType: OrderType.initial,
      treatmentFeeTvaRate: s.treatmentFeeTvaRate.toFixed(3),
      treatmentFeeHt: s.treatmentFeeHt.toFixed(3),
      treatmentFeeCbctHt: s.treatmentFeeCbctHt?.toFixed(3) ?? null,
    };
    expect(fixed(orderChargeFromSnapshot(stored)?.due ?? null)).toBe(
      fixed(due.due),
    );
  });

  it('no snapshot (legacy TTC figures): no lines, nothing rebuilt', () => {
    const legacy = {
      orderType: OrderType.initial,
      treatmentFeeTvaRate: null,
      treatmentFeeHt: null,
      treatmentFeeCbctHt: null,
    };
    expect(hasChargeSnapshot(legacy)).toBe(false);
    expect(linesFromSnapshot(legacy)).toEqual([]);
    expect(orderChargeFromSnapshot(legacy)).toBeNull();
    expect(
      hasChargeSnapshot({
        treatmentFeeTvaRate: d('19'),
        treatmentFeeHt: d('0'),
      }),
    ).toBe(true);
  });

  it('JSON helpers: 3-decimal numbers, null kept', () => {
    expect(chargeLineJson(fee.lines[1])).toEqual({
      code: 'cbct',
      ht: 50,
      tva: 9.5,
      ttc: 59.5,
    });
    expect(snapshotRate(d('7.125'))).toBe(7.125);
    expect(snapshotRate(null)).toBeNull();
  });
});
