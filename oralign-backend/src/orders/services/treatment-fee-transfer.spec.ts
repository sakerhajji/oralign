import {
  PaymentMethod,
  PaymentPurpose,
  PaymentRecordStatus,
  Prisma,
} from '@prisma/client';
import {
  assertNoCardFeeInFlight,
  currentFeeRefusal,
  declaredFeeAuditMetadata,
  feeFacts,
  hasCardFeeInFlight,
  isAwaitingFee,
  isRefusedFee,
  keptDeclaration,
  lockFee,
  LOCKED_FEE_SELECT,
  newDeclarationData,
  SETTLED_IN_PERSON_FEE_DATA,
  WITHDRAWN_FEE_DATA,
} from './treatment-fee-transfer';
import {
  IN_FLIGHT_PAYMENT_STATUSES,
  PAYMENT_ATTEMPT_IN_PROGRESS,
} from '../../payments/services/payment-rules';

const d = (value: string) => new Prisma.Decimal(value);
const at = new Date('2026-11-27T09:30:00.000Z');

describe('newDeclarationData (a new fee declaration)', () => {
  it('names the declaration by its instant and clears the review and any refusal', () => {
    expect(newDeclarationData(at, 'fee-key-0001')).toEqual({
      treatmentFeeDeclaredAt: at,
      treatmentFeeReviewOpenedAt: null,
      treatmentFeeRejectedAt: null,
      treatmentFeeRejectedById: null,
      treatmentFeeRejectedByName: null,
      treatmentFeeRejectionReason: null,
      treatmentFeeDeclarationKey: 'fee-key-0001',
    });
  });

  it('an admin declaration without a key clears the previous key', () => {
    expect(newDeclarationData(at, null).treatmentFeeDeclarationKey).toBeNull();
  });
});

describe('WITHDRAWN_FEE_DATA (the fee payable again)', () => {
  it('clears the method, status, amounts, receipt pointer, review and refusal', () => {
    for (const value of Object.values(WITHDRAWN_FEE_DATA)) {
      expect(value).toBeNull();
    }
    expect(Object.keys(WITHDRAWN_FEE_DATA)).toEqual(
      expect.arrayContaining([
        'treatmentFeePaymentMethod',
        'treatmentFeePaymentStatus',
        'treatmentFeeProofPath',
        'treatmentFeeAmount',
        'treatmentFeeStampAmount',
        'treatmentFeeDeclaredAt',
        'treatmentFeeReviewOpenedAt',
        'treatmentFeeRejectionReason',
      ]),
    );
  });

  it('never touches the paid date or the declaration key', () => {
    expect(WITHDRAWN_FEE_DATA).not.toHaveProperty('treatmentFeePaidAt');
    expect(WITHDRAWN_FEE_DATA).not.toHaveProperty('treatmentFeeDeclarationKey');
  });

  it('nulls the whole TVA snapshot (the CHECK wants all three together)', () => {
    expect(WITHDRAWN_FEE_DATA).toMatchObject({
      treatmentFeeTvaRate: null,
      treatmentFeeHt: null,
      treatmentFeeCbctHt: null,
    });
  });
});

describe('declaredFeeAuditMetadata (never a path)', () => {
  it('the fee due, the cash, the stamp and the retenue as declared', () => {
    // 350 due + 1 stamp - 3.500 retenue (1 %) = 347.500 cash.
    const metadata = declaredFeeAuditMetadata(
      {
        treatmentFeePaymentMethod: PaymentMethod.bank_transfer,
        treatmentFeeAmount: d('347.500'),
        treatmentFeeWithholdingRate: d('1.00'),
        treatmentFeeWithholdingAmount: d('3.500'),
        treatmentFeeStampAmount: d('1.000'),
        treatmentFeeProofPath: '/uploads/orders/o-1/payment-proofs/r.jpg',
      },
      { declaredAt: at, reason: 'Montant différent' },
    );
    expect(metadata).toEqual({
      method: 'bank_transfer',
      amount: 350,
      cashAmount: 347.5,
      stampAmount: 1,
      withholdingRate: 1,
      withholdingAmount: 3.5,
      hasProof: true,
      declaredAt: at.toISOString(),
      reason: 'Montant différent',
    });
    expect(JSON.stringify(metadata)).not.toMatch(/uploads|path/i);
  });

  it('adds the TVA snapshot when the fee holds one (rate, fee HT, CBCT HT)', () => {
    // 300 + 50 HT @ 19 = 416.500 due, + 1 stamp = 417.500 cash.
    const metadata = declaredFeeAuditMetadata({
      treatmentFeePaymentMethod: PaymentMethod.card,
      treatmentFeeAmount: d('417.500'),
      treatmentFeeStampAmount: d('1.000'),
      treatmentFeeTvaRate: d('19.000'),
      treatmentFeeHt: d('300.000'),
      treatmentFeeCbctHt: d('50.000'),
    });
    expect(metadata).toEqual({
      method: 'card',
      amount: 416.5,
      cashAmount: 417.5,
      stampAmount: 1,
      tvaRate: 19,
      ht: 300,
      cbctHt: 50,
      hasProof: false,
    });
  });

  it('a snapshot without CBCT says cbctHt null; a 3-decimal rate is kept', () => {
    expect(
      declaredFeeAuditMetadata({
        treatmentFeePaymentMethod: PaymentMethod.cash,
        treatmentFeeAmount: d('128.550'),
        treatmentFeeTvaRate: d('7.125'),
        treatmentFeeHt: d('120.000'),
        treatmentFeeCbctHt: null,
      }),
    ).toMatchObject({ tvaRate: 7.125, ht: 120, cbctHt: null });
  });

  it('a legacy fee (no snapshot) has no snapshot fields', () => {
    const metadata = declaredFeeAuditMetadata({
      treatmentFeePaymentMethod: PaymentMethod.cash,
      treatmentFeeAmount: d('350'),
      treatmentFeeTvaRate: null,
      treatmentFeeHt: null,
      treatmentFeeCbctHt: null,
    });
    expect(metadata).not.toHaveProperty('tvaRate');
    expect(metadata).not.toHaveProperty('ht');
    expect(metadata).not.toHaveProperty('cbctHt');
  });

  it('a legacy declaration without stamp or method still reads as a transfer of its cash', () => {
    expect(
      declaredFeeAuditMetadata(
        { treatmentFeePaymentMethod: null, treatmentFeeAmount: d('350') },
        { overrideNote: 'Relevé vu' },
      ),
    ).toEqual({
      method: 'bank_transfer',
      amount: 350,
      hasProof: false,
      overrideNote: 'Relevé vu',
    });
  });
});

describe('isAwaitingFee', () => {
  it.each([
    [null, PaymentRecordStatus.awaiting_confirmation, true],
    [null, PaymentRecordStatus.rejected, false],
    [null, PaymentRecordStatus.success, false],
    [null, null, false],
    [at, PaymentRecordStatus.awaiting_confirmation, false],
  ])('paidAt %p, status %p → %p', (paidAt, status, expected) => {
    expect(
      isAwaitingFee({
        treatmentFeePaidAt: paidAt,
        treatmentFeePaymentStatus: status,
      }),
    ).toBe(expected);
  });

  it('the locked read covers what the guards compare, keep and patch', () => {
    expect(Object.keys(LOCKED_FEE_SELECT).sort()).toEqual(
      [
        'treatmentFeeDeclarationKey',
        'treatmentFeeDeclaredAt',
        'treatmentFeePaidAt',
        'treatmentFeePaymentStatus',
        'treatmentFeeProofPath',
        'treatmentFeeReviewOpenedAt',
        'treatmentFeePaymentMethod',
        'treatmentFeeAmount',
        'treatmentFeeWithholdingAmount',
        'treatmentFeeWithholdingRate',
        'treatmentFeeStampAmount',
        'treatmentFeeWithholdingThreshold',
        'treatmentFeeRejectedAt',
        'treatmentFeeRejectionReason',
        'treatmentFeeTvaRate',
        'treatmentFeeHt',
        'treatmentFeeCbctHt',
        'status',
        'orderType',
        'orderCode',
        'parentOrderId',
        'cbctFeeAmount',
        'supplementalRequest',
        'quotation',
      ].sort(),
    );
    expect(LOCKED_FEE_SELECT.supplementalRequest).toEqual({
      select: {
        id: true,
        reviewStatus: true,
        coverageStatus: true,
        chargeHt: true,
      },
    });
    expect(LOCKED_FEE_SELECT.quotation).toEqual({
      select: { status: true, deletedAt: true },
    });
  });
});

describe('isRefusedFee, feeFacts and keptDeclaration', () => {
  const fee = (
    over: Partial<{
      treatmentFeePaidAt: Date | null;
      treatmentFeePaymentStatus: PaymentRecordStatus | null;
      treatmentFeeRejectedAt: Date | null;
    }> = {},
  ) => ({
    treatmentFeePaidAt: null,
    treatmentFeePaymentStatus: null,
    treatmentFeeRejectedAt: null,
    ...over,
  });
  const awaiting = fee({
    treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation,
  });
  const refused = fee({
    treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
    treatmentFeeRejectedAt: at,
  });
  const paid = fee({
    treatmentFeePaidAt: at,
    treatmentFeePaymentStatus: PaymentRecordStatus.success,
  });

  it('isRefusedFee is the rule currentFeeRefusal shows', () => {
    expect(isRefusedFee(refused)).toBe(true);
    expect(isRefusedFee({ ...refused, treatmentFeeRejectedAt: null })).toBe(
      false,
    );
    expect(isRefusedFee({ ...refused, treatmentFeePaidAt: at })).toBe(false);
    expect(isRefusedFee(awaiting)).toBe(false);
    expect(isRefusedFee(fee())).toBe(false);
  });

  it('feeFacts: paid, awaiting, refused', () => {
    expect(feeFacts(fee())).toEqual({
      paid: false,
      awaiting: false,
      refused: false,
    });
    expect(feeFacts(paid)).toEqual({
      paid: true,
      awaiting: false,
      refused: false,
    });
    expect(feeFacts(awaiting)).toEqual({
      paid: false,
      awaiting: true,
      refused: false,
    });
    expect(feeFacts(refused)).toEqual({
      paid: false,
      awaiting: false,
      refused: true,
    });
  });

  it('an awaiting declaration is always kept', () => {
    expect(keptDeclaration(awaiting)).toBe('awaiting');
    expect(keptDeclaration(awaiting, 'live')).toBe('awaiting');
    expect(keptDeclaration(awaiting, 'refused_declaration')).toBe('awaiting');
  });

  it('a refused declaration is kept only when recorded as such', () => {
    expect(keptDeclaration(refused, 'refused_declaration')).toBe('refused');
    expect(keptDeclaration(refused, 'live')).toBeNull();
    expect(keptDeclaration(refused)).toBeNull();
    expect(keptDeclaration(refused, null)).toBeNull();
  });

  it('nothing declared, or paid: live', () => {
    expect(keptDeclaration(fee(), 'refused_declaration')).toBeNull();
    expect(keptDeclaration(paid, 'refused_declaration')).toBeNull();
  });
});

describe('lockFee and the card-in-flight guard', () => {
  it('locks the order row, then reads the fee columns under the lock', async () => {
    const calls: string[] = [];
    const row = { treatmentFeePaidAt: null };
    const tx = {
      $queryRaw: jest.fn((strings: TemplateStringsArray, id: string) => {
        calls.push(`lock:${strings.join('?')}:${id}`);
        return Promise.resolve([]);
      }),
      dentalOrder: {
        findUnique: jest.fn(() => {
          calls.push('read');
          return Promise.resolve(row);
        }),
      },
    };
    await expect(
      lockFee(tx as unknown as Parameters<typeof lockFee>[0], 'o-1'),
    ).resolves.toBe(row);
    expect(calls).toEqual([
      'lock:SELECT id FROM "DentalOrder" WHERE id = ? FOR UPDATE:o-1',
      'read',
    ]);
    expect(tx.dentalOrder.findUnique).toHaveBeenCalledWith({
      where: { id: 'o-1' },
      select: LOCKED_FEE_SELECT,
    });
  });

  it('404 when the order does not exist', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      dentalOrder: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      lockFee(tx as unknown as Parameters<typeof lockFee>[0], 'gone'),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  const payments = (live: { id: string } | null) => ({
    payment: { findFirst: jest.fn().mockResolvedValue(live) },
  });

  it('reads the live card attempts on the order fee', async () => {
    const tx = payments(null);
    await expect(
      hasCardFeeInFlight(
        tx as unknown as Parameters<typeof hasCardFeeInFlight>[0],
        'o-1',
      ),
    ).resolves.toBe(false);
    expect(tx.payment.findFirst).toHaveBeenCalledWith({
      where: {
        orderId: 'o-1',
        purpose: PaymentPurpose.treatment_fee,
        paymentMethod: PaymentMethod.card,
        status: { in: IN_FLIGHT_PAYMENT_STATUSES },
      },
      select: { id: true },
    });
  });

  it('a live attempt: true, and the assert is a 409 PAYMENT_ATTEMPT_IN_PROGRESS', async () => {
    const tx = payments({ id: 'p-1' }) as unknown as Parameters<
      typeof hasCardFeeInFlight
    >[0];
    await expect(hasCardFeeInFlight(tx, 'o-1')).resolves.toBe(true);
    await expect(assertNoCardFeeInFlight(tx, 'o-1')).rejects.toMatchObject({
      statusCode: 409,
      errorCode: PAYMENT_ATTEMPT_IN_PROGRESS,
    });
  });

  it('no attempt: the assert lets it through', async () => {
    const tx = payments(null) as unknown as Parameters<
      typeof assertNoCardFeeInFlight
    >[0];
    await expect(assertNoCardFeeInFlight(tx, 'o-1')).resolves.toBeUndefined();
  });
});

describe('SETTLED_IN_PERSON_FEE_DATA (cash / cheque after a refused transfer)', () => {
  it('clears the declaration, its review, its refusal and the receipt pointer', () => {
    expect(SETTLED_IN_PERSON_FEE_DATA).toEqual({
      treatmentFeeProofPath: null,
      treatmentFeeDeclaredAt: null,
      treatmentFeeReviewOpenedAt: null,
      treatmentFeeRejectedAt: null,
      treatmentFeeRejectedById: null,
      treatmentFeeRejectedByName: null,
      treatmentFeeRejectionReason: null,
    });
  });
});

describe('currentFeeRefusal', () => {
  const refused = {
    treatmentFeePaidAt: null,
    treatmentFeePaymentStatus: PaymentRecordStatus.rejected,
    treatmentFeeRejectedAt: at,
    treatmentFeeRejectionReason: 'Reçu illisible',
  };

  it('shows the refusal while the fee stands refused', () => {
    expect(currentFeeRefusal(refused)).toEqual({
      rejectedAt: at,
      rejectionReason: 'Reçu illisible',
    });
  });

  it.each([
    { treatmentFeePaidAt: at },
    { treatmentFeePaymentStatus: PaymentRecordStatus.success },
    { treatmentFeePaymentStatus: PaymentRecordStatus.awaiting_confirmation },
    { treatmentFeeRejectedAt: null },
  ])('a stale refusal reads as none (%p)', (over) => {
    expect(currentFeeRefusal({ ...refused, ...over })).toEqual({
      rejectedAt: null,
      rejectionReason: null,
    });
  });
});
