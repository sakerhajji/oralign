import { Logger } from '@nestjs/common';
import {
  BatchStatus,
  BatchUnlockSource,
  NotificationType,
  OrderType,
  PaymentMethod,
  SupplementalCoverageStatus,
  UserRole,
} from '@prisma/client';
import type { OrderNotificationService } from '../../mail/order-notification.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { NotificationsService } from '../services/notifications.service';
import type {
  BatchUnlockedEvent,
  PaymentEvent,
  TransferClosedEvent,
  TreatmentFeeEvent,
  TreatmentFeeRejectedEvent,
} from '../events/notification-events';
import { NotificationsListener } from './notifications.listener';

function makeListener(
  batch: {
    fromStep: number;
    toStep: number;
    status: BatchStatus;
    unlockSource: BatchUnlockSource | null;
  } | null = null,
  unlimited = false,
) {
  type BroadcastArgs = Parameters<NotificationsService['broadcastToAdmins']>[0];
  type CreateArgs = Parameters<NotificationsService['create']>[0];
  const broadcastToAdmins = jest
    .fn<Promise<number>, [BroadcastArgs]>()
    .mockResolvedValue(1);
  const create = jest
    .fn<Promise<unknown>, [CreateArgs]>()
    .mockResolvedValue({});
  const resolveSubject = jest.fn().mockResolvedValue(2);
  const resolveTreatmentFeeSubjects = jest.fn().mockResolvedValue(1);
  const markSubjectRead = jest.fn().mockResolvedValue({ updated: 1 });
  const notifyDentistPendingApproval = jest.fn().mockResolvedValue(undefined);
  const notifications = {
    broadcastToAdmins,
    create,
    resolveSubject,
    resolveTreatmentFeeSubjects,
    markSubjectRead,
  } as unknown as NotificationsService;
  const orderNotifications = {
    notifyDentistPendingApproval,
  } as unknown as OrderNotificationService;
  const findUnique = jest.fn().mockResolvedValue({
    quotation: { isUnlimitedSteps: unlimited },
    // The planned totals the range is trimmed to (approved plan: 14 / 14).
    order: {
      archTreatment: null,
      treatBothArch: true,
      totalAligners: null,
      treatmentPlans: [{ totalUpperAligners: 14, totalLowerAligners: 14 }],
      quotation: {
        maxStepsPerArch: 20,
        isUnlimitedSteps: unlimited,
        deletedAt: null,
      },
    },
    installment: { stepBatch: batch },
  });
  const prisma = { payment: { findUnique } } as unknown as PrismaService;

  return {
    listener: new NotificationsListener(
      notifications,
      orderNotifications,
      prisma,
    ),
    broadcastToAdmins,
    create,
    resolveSubject,
    resolveTreatmentFeeSubjects,
    markSubjectRead,
    notifyDentistPendingApproval,
    findUnique,
  };
}

describe('NotificationsListener user registration', () => {
  const payload = {
    userId: 'user-1',
    fullName: 'Dr Test',
    email: 'doctor@example.com',
    role: UserRole.dentist,
  };

  it('notifies admins in-app and by email as soon as an account is created', async () => {
    const { listener, broadcastToAdmins, notifyDentistPendingApproval } =
      makeListener();

    await listener.onUserRegistered(payload);

    const [notification] = broadcastToAdmins.mock.calls[0];
    expect(notification.link).toBe('/dashboard/users');
    expect(notification.metadata).toMatchObject({ userId: payload.userId });
    expect(notifyDentistPendingApproval).toHaveBeenCalledWith({
      fullName: payload.fullName,
      email: payload.email,
      role: payload.role,
    });
  });

  it('keeps registration notifications resilient when email delivery fails', async () => {
    const logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { listener, broadcastToAdmins, notifyDentistPendingApproval } =
      makeListener();
    notifyDentistPendingApproval.mockRejectedValueOnce(
      new Error('SMTP unavailable'),
    );

    await expect(listener.onUserRegistered(payload)).resolves.toBeUndefined();
    expect(broadcastToAdmins).toHaveBeenCalledTimes(1);
    logError.mockRestore();
  });
});

describe('NotificationsListener supplemental requests', () => {
  const request = {
    orderId: 'child-1',
    orderCode: 'CASE-001-WAR-01',
    parentOrderId: 'parent-1',
    requestType: OrderType.warranty,
    doctorId: 'u-doc',
    doctorName: 'Dr. Amine',
    patientName: 'Sarah Morgan',
  } as const;

  it('asks the admins to review a submitted request, named in both languages', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onSupplementalOrderSubmitted(request);

    const [notification] = broadcastToAdmins.mock.calls[0];
    expect(notification.link).toBe('/dashboard/orders/child-1');
    expect(notification.title).toEqual({
      en: 'Supplemental request to review: warranty claim',
      fr: 'Demande complémentaire à examiner : demande de garantie',
    });
    expect(notification.metadata).toEqual({
      orderId: 'child-1',
      parentOrderId: 'parent-1',
      requestType: OrderType.warranty,
    });
  });

  it('tells the owning doctor about a decision, with the reason', async () => {
    const { listener, create } = makeListener();

    await listener.onSupplementalOrderReviewed({
      ...request,
      decision: 'rejected',
      coverageStatus: SupplementalCoverageStatus.warranty_rejected,
      reason: 'Wear, not a defect',
    });

    const [notification] = create.mock.calls[0];
    expect(notification.recipientId).toBe('u-doc');
    expect(notification.title).toEqual({
      en: 'Supplemental request declined: warranty claim',
      fr: 'Demande complémentaire refusée : demande de garantie',
    });
    expect(notification.message).toEqual({
      en: 'patient Sarah Morgan · CASE-001-WAR-01 · Wear, not a defect',
      fr: 'patient Sarah Morgan · CASE-001-WAR-01 · Wear, not a defect',
    });
    expect(notification.metadata).toMatchObject({
      decision: 'rejected',
      coverageStatus: SupplementalCoverageStatus.warranty_rejected,
    });
  });

  it('tells the doctor the price of a request approved as chargeable', async () => {
    const { listener, create } = makeListener();

    await listener.onSupplementalOrderReviewed({
      ...request,
      orderCode: 'CASE-001-REP-01',
      requestType: OrderType.replacement,
      decision: 'approved',
      coverageStatus: SupplementalCoverageStatus.chargeable,
      reason: null,
      chargeHt: '120.000',
      chargeTtc: '142.800',
      tvaRate: 19,
      currency: 'TND',
    });

    const [notification] = create.mock.calls[0];
    expect(notification.message).toEqual({
      en: 'patient Sarah Morgan · CASE-001-REP-01 · Amount: 142.800 TND incl. VAT (120.000 excl. VAT + 19\u00a0% VAT), to be paid before production starts.',
      fr: 'patient Sarah Morgan · CASE-001-REP-01 · Montant : 142.800 TND TTC (120.000 HT + TVA 19\u00a0%), à régler pour lancer la fabrication.',
    });
    expect(notification.metadata).toMatchObject({
      chargeHt: '120.000',
      chargeTtc: '142.800',
      tvaRate: 19,
    });
  });

  it('adds no amount to an included approval', async () => {
    const { listener, create } = makeListener();

    await listener.onSupplementalOrderReviewed({
      ...request,
      requestType: OrderType.additional_aligners,
      decision: 'approved',
      coverageStatus: SupplementalCoverageStatus.included,
      reason: null,
      chargeHt: null,
      chargeTtc: null,
    });

    const [notification] = create.mock.calls[0];
    expect(notification.message).toEqual({
      en: 'patient Sarah Morgan · CASE-001-WAR-01',
      fr: 'patient Sarah Morgan · CASE-001-WAR-01',
    });
    expect(notification.metadata).not.toHaveProperty('chargeTtc');
  });

  it('tells the doctor an amount was set, to pay, with a link to the request', async () => {
    const { listener, create } = makeListener();

    await listener.onSupplementalChargeSet({
      ...request,
      orderCode: 'CASE-001-TRF-01',
      requestType: OrderType.transfer_template,
      chargeHt: '50.000',
      chargeTtc: '59.500',
      tvaRate: 19,
      currency: 'TND',
      previousChargeHt: null,
    });

    const [notification] = create.mock.calls[0];
    expect(notification.recipientId).toBe('u-doc');
    expect(notification.type).toBe(NotificationType.supplemental_charge_set);
    expect(notification.link).toBe('/dashboard/orders/child-1');
    expect(notification.title).toEqual({
      en: 'Amount set: Transfer template',
      fr: 'Montant fixé : Gouttière de transfert',
    });
    expect(notification.message).toEqual({
      en: 'Sarah Morgan · CASE-001-TRF-01 · 59.500 TND incl. VAT to pay.',
      fr: 'Sarah Morgan · CASE-001-TRF-01 · 59.500 TND TTC à régler.',
    });
  });
});

describe('NotificationsListener quotes re-priced at the switch to HT', () => {
  it('tells the doctor the old and the new total, the rate with a no-break space', async () => {
    const { listener, create, broadcastToAdmins } = makeListener();

    await listener.onQuotationRepriced({
      quotationId: 'q-1',
      quotationNumber: 'DEV-2026-0007',
      orderId: 'order-1',
      orderCode: 'ORD-1',
      doctorId: 'u-doc',
      patientName: 'Sarah',
      previousTotal: '845.000',
      newTotal: '1005.550',
      currency: 'TND',
      tvaRate: 7.5,
    });

    expect(broadcastToAdmins).not.toHaveBeenCalled();
    const [row] = create.mock.calls[0];
    expect(row.recipientId).toBe('u-doc');
    expect(row.type).toBe(NotificationType.quotation_repriced);
    expect(row.link).toBe('/dashboard/orders/order-1');
    expect(row.title).toEqual({
      en: 'Quote updated: prices excl. VAT + VAT',
      fr: 'Devis mis à jour : prix HT + TVA',
    });
    expect(row.message).toEqual({
      en: 'The quote for Sarah (ORD-1) goes from 845.000 TND to 1005.550 TND incl. VAT: prices are now excl. VAT and 7.5\u00a0% VAT is added.',
      fr: "Le devis de Sarah (ORD-1) passe de 845.000 TND à 1005.550 TND TTC : les tarifs sont désormais HT et la TVA (7,5\u00a0%) s'y ajoute.",
    });
  });
});

describe('NotificationsListener duplicate card charges (admins)', () => {
  it('asks every admin to refund a fee charged twice, never the doctor', async () => {
    const { listener, create, broadcastToAdmins } = makeListener();

    await listener.onDuplicateCharge({
      paymentId: 'pay-late',
      orderId: 'order-1',
      orderCode: 'ORD-1',
      doctorId: 'u-doc',
      doctorName: 'Dr. Amine',
      patientName: 'Sarah',
      amount: '417.5',
      currency: 'TND',
      purpose: 'treatment_fee',
      installmentNumber: null,
    });

    expect(create).not.toHaveBeenCalled();
    const [row] = broadcastToAdmins.mock.calls[0];
    expect(row.type).toBe(NotificationType.system_message);
    expect(row.link).toBe('/dashboard/orders/order-1');
    expect(row.title).toEqual({
      en: 'Card payment charged twice: refund needed',
      fr: 'Paiement par carte encaissé en double : à rembourser',
    });
    expect(row.message).toEqual({
      en: 'Dr. Amine · patient Sarah · order ORD-1 — 417.5 TND was charged by card for the treatment fee, already paid by another payment. Refund the practitioner.',
      fr: 'Dr. Amine · patient Sarah · commande ORD-1 — 417.5 TND encaissés par carte pour les honoraires de traitement, déjà réglés par un autre paiement. Remboursez le praticien.',
    });
    expect(row.metadata).toMatchObject({
      paymentId: 'pay-late',
      purpose: 'treatment_fee',
      duplicateCharge: true,
    });
  });

  it('names a paid supplemental charge by kind and code, never « the treatment fee »', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onDuplicateCharge({
      paymentId: 'pay-late',
      orderId: 'child-1',
      orderCode: 'ORD-12-S1',
      doctorId: 'u-doc',
      doctorName: 'Dr. Amine',
      patientName: 'Sarah',
      amount: '143.8',
      currency: 'TND',
      purpose: 'treatment_fee',
      installmentNumber: null,
      orderType: OrderType.replacement,
      parentOrderId: 'order-12',
      parentOrderCode: 'ORD-12',
    });

    const [row] = broadcastToAdmins.mock.calls[0];
    expect(row.link).toBe('/dashboard/orders/child-1');
    expect(row.message).toEqual({
      en: 'Dr. Amine · patient Sarah · order ORD-12-S1 — 143.8 TND was charged by card for the supplemental charge Replacement aligners — ORD-12-S1, already paid by another payment. Refund the practitioner.',
      fr: "Dr. Amine · patient Sarah · commande ORD-12-S1 — 143.8 TND encaissés par carte pour le supplément Remplacement d'aligneurs — ORD-12-S1, déjà réglé par un autre paiement. Remboursez le praticien.",
    });
    expect(JSON.stringify(row.message)).not.toContain('honoraires');
    expect(row.metadata).toMatchObject({
      paymentId: 'pay-late',
      purpose: 'treatment_fee',
      duplicateCharge: true,
      orderType: OrderType.replacement,
      parentOrderId: 'order-12',
      parentOrderCode: 'ORD-12',
    });
  });

  it('an initial case keeps « the treatment fee », no child metadata', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onDuplicateCharge({
      paymentId: 'pay-late',
      orderId: 'order-1',
      orderCode: null,
      doctorId: 'u-doc',
      doctorName: null,
      patientName: null,
      amount: '417.5',
      currency: 'TND',
      purpose: 'treatment_fee',
      installmentNumber: null,
      orderType: OrderType.initial,
      parentOrderId: null,
      parentOrderCode: null,
    });

    const [row] = broadcastToAdmins.mock.calls[0];
    expect(row.message).toEqual({
      en: '417.5 TND was charged by card for the treatment fee, already paid by another payment. Refund the practitioner.',
      fr: '417.5 TND encaissés par carte pour les honoraires de traitement, déjà réglés par un autre paiement. Remboursez le praticien.',
    });
    expect(row.metadata).not.toHaveProperty('orderType');
  });

  it('names the installment of a duplicate installment charge', async () => {
    const { listener, broadcastToAdmins } = makeListener();
    await listener.onDuplicateCharge({
      paymentId: 'pay-late',
      orderId: 'order-1',
      orderCode: null,
      doctorId: 'u-doc',
      doctorName: null,
      patientName: null,
      amount: '1001',
      currency: 'TND',
      purpose: 'installment',
      installmentNumber: 2,
    });
    const [row] = broadcastToAdmins.mock.calls[0];
    expect(row.message).toEqual({
      en: '1001 TND was charged by card for installment 2, already paid by another payment. Refund the practitioner.',
      fr: "1001 TND encaissés par carte pour l'échéance 2, déjà réglée par un autre paiement. Remboursez le praticien.",
    });
  });
});

// ─── Bank transfers (spec §2) ─────────────────────────────────────────

const PAYMENT_ID = 'pay-1';
const ORDER_ID = 'order-1';
const DECLARED_AT = '2026-11-27T09:30:00.000Z';
const FEE_KEY = `treatment_fee:${ORDER_ID}:${Date.parse(DECLARED_AT)}`;

const payment: PaymentEvent = {
  paymentId: PAYMENT_ID,
  quotationId: 'q-1',
  orderId: ORDER_ID,
  orderCode: 'ORD-1',
  doctorId: 'u-doc',
  doctorName: 'Dr. Amine',
  patientName: 'Sarah',
  amount: '793.000',
  withholdingAmount: '0',
  stampAmount: '1.000',
  currency: 'TND',
  method: PaymentMethod.bank_transfer,
  installmentNumber: 2,
};

const fee: TreatmentFeeEvent = {
  orderId: ORDER_ID,
  orderCode: 'ORD-1',
  doctorId: 'u-doc',
  doctorName: 'Dr. Amine',
  patientName: 'Sarah',
  amount: '301.000',
  currency: 'TND',
  method: PaymentMethod.bank_transfer,
  declaredAt: DECLARED_AT,
};

describe('NotificationsListener transfer receipts (admins)', () => {
  it('gives every admin an unread row per installment declaration (its subject)', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onPaymentDeclared(payment);

    const [row] = broadcastToAdmins.mock.calls[0];
    expect(row.type).toBe(NotificationType.payment_declared);
    expect(row.subjectKey).toBe(`installment:${PAYMENT_ID}`);
    expect(row.link).toBe(
      `/dashboard/payments/pending?review=installment%3A${PAYMENT_ID}`,
    );
  });

  it('names a fee declaration by its declaredAt (a re-upload is a new subject)', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onTreatmentFeeDeclared(fee);

    const [row] = broadcastToAdmins.mock.calls[0];
    expect(row.type).toBe(NotificationType.treatment_fee_declared);
    expect(row.subjectKey).toBe(FEE_KEY);
    expect(row.link).toBe(
      `/dashboard/payments/pending?review=${encodeURIComponent(FEE_KEY)}`,
    );
  });

  it('writes a fee row without subject when a legacy emitter sends no declaredAt', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onTreatmentFeeDeclared({ ...fee, declaredAt: null });

    expect(broadcastToAdmins.mock.calls[0][0].subjectKey).toBeNull();
  });

  it("marks only the opening admin's rows read when a receipt is opened", async () => {
    const { listener, markSubjectRead, resolveSubject } = makeListener();

    await listener.onTransferReviewOpened({
      kind: 'installment',
      subjectKey: `installment:${PAYMENT_ID}`,
      orderId: ORDER_ID,
      paymentId: PAYMENT_ID,
      adminId: 'u-admin-2',
      firstOpen: false,
      reviewOpenedAt: DECLARED_AT,
    });

    expect(markSubjectRead).toHaveBeenCalledWith(
      { userId: 'u-admin-2', role: UserRole.admin },
      `installment:${PAYMENT_ID}`,
    );
    expect(resolveSubject).not.toHaveBeenCalled();
  });

  it.each([
    ['onPaymentWithdrawn', 'installment'],
    ['onPaymentSuperseded', 'installment'],
    ['onTreatmentFeeWithdrawn', 'treatment_fee'],
    ['onTreatmentFeeSuperseded', 'treatment_fee'],
  ] as const)(
    '%s resolves the CLOSED subject for every admin, with no new row',
    async (handler, kind) => {
      const { listener, resolveSubject, create, broadcastToAdmins } =
        makeListener();
      const closed: TransferClosedEvent = {
        kind,
        subjectKey: kind === 'installment' ? 'installment:old-1' : FEE_KEY,
        reason: handler.endsWith('Withdrawn') ? 'withdrawn' : 'superseded',
        orderId: ORDER_ID,
        doctorId: 'u-doc',
        actorId: 'u-doc',
      };

      await listener[handler](closed);

      expect(resolveSubject).toHaveBeenCalledWith(closed.subjectKey);
      expect(create).not.toHaveBeenCalled();
      expect(broadcastToAdmins).not.toHaveBeenCalled();
    },
  );
});

describe('NotificationsListener transfer decisions (doctor)', () => {
  it('resolves the subject and names the released steps on a validation', async () => {
    const { listener, create, resolveSubject, findUnique } = makeListener({
      fromStep: 5,
      toStep: 7,
      status: BatchStatus.unlocked,
      unlockSource: BatchUnlockSource.payment,
    });

    await listener.onPaymentConfirmed(payment);

    expect(resolveSubject).toHaveBeenCalledWith(`installment:${PAYMENT_ID}`);
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: PAYMENT_ID } }),
    );
    const [row] = create.mock.calls[0];
    expect(row.recipientId).toBe('u-doc');
    expect(row.type).toBe(NotificationType.payment_confirmed);
    expect(row.message).toEqual({
      en: '793.000 TND for patient Sarah (ORD-1) has been confirmed — installment #2 is now paid. Steps 5–7 unlocked.',
      fr: "793.000 TND pour le patient Sarah (ORD-1) ont été confirmés — l'échéance n°2 est désormais payée. Étapes 5–7 débloquées.",
    });
    expect(row.metadata).toMatchObject({ fromStep: 5, toStep: 7 });
  });

  it('names no range when an admin had released the batch by hand', async () => {
    const { listener, create } = makeListener({
      fromStep: 5,
      toStep: 7,
      status: BatchStatus.unlocked,
      unlockSource: BatchUnlockSource.manual,
    });

    await listener.onPaymentConfirmed(payment);

    const message = create.mock.calls[0][0].message as { fr: string };
    expect(message.fr).not.toContain('Étapes');
  });

  it('names no range on an unlimited-step pack (placeholder batches)', async () => {
    const { listener, create } = makeListener(
      {
        fromStep: 2,
        toStep: 2,
        status: BatchStatus.unlocked,
        unlockSource: BatchUnlockSource.payment,
      },
      true,
    );

    await listener.onPaymentConfirmed(payment);

    const message = create.mock.calls[0][0].message as { en: string };
    expect(message.en).not.toContain('Step');
  });

  it('falls back to the plain validation when the installment has no batch', async () => {
    const { listener, create } = makeListener(null);

    await listener.onPaymentConfirmed(payment);

    const [row] = create.mock.calls[0];
    expect(row.message).toEqual({
      en: '793.000 TND for patient Sarah (ORD-1) has been confirmed — installment #2 is now paid.',
      fr: "793.000 TND pour le patient Sarah (ORD-1) ont été confirmés — l'échéance n°2 est désormais payée.",
    });
    expect(row.metadata).toMatchObject({ fromStep: null, toStep: null });
  });

  it('still sends the plain validation when the released range cannot be read', async () => {
    const logWarn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
    const { listener, create, findUnique } = makeListener({
      fromStep: 5,
      toStep: 7,
      status: BatchStatus.unlocked,
      unlockSource: BatchUnlockSource.payment,
    });
    findUnique.mockRejectedValueOnce(new Error('db down'));

    await listener.onPaymentConfirmed(payment);

    expect(create).toHaveBeenCalledTimes(1);
    const [row] = create.mock.calls[0];
    expect(row.type).toBe(NotificationType.payment_confirmed);
    expect((row.message as { fr: string }).fr).not.toContain('Étapes');
    expect(logWarn).toHaveBeenCalled();
    logWarn.mockRestore();
  });

  it('names the released steps on a cash / cheque confirmation too', async () => {
    const { listener, create, broadcastToAdmins } = makeListener({
      fromStep: 5,
      toStep: 7,
      status: BatchStatus.unlocked,
      unlockSource: BatchUnlockSource.payment,
    });

    await listener.onCashPaymentRecorded({
      ...payment,
      method: PaymentMethod.cash,
    });

    const [row] = create.mock.calls[0];
    expect(row.recipientId).toBe('u-doc');
    expect(row.type).toBe(NotificationType.payment_confirmed);
    expect(row.message).toEqual({
      en: '793.000 TND cash for patient Sarah (ORD-1) has been recorded by the team — installment #2. Steps 5–7 unlocked.',
      fr: "793.000 TND en espèces pour le patient Sarah (ORD-1) ont été enregistrés par l'équipe — échéance n°2. Étapes 5–7 débloquées.",
    });
    expect(row.metadata).toMatchObject({ fromStep: 5, toStep: 7 });
    // The admins' item stays a plain booking line.
    const admin = broadcastToAdmins.mock.calls[0][0].message as { fr: string };
    expect(admin.fr).not.toContain('Étapes');
  });

  it('names no range on a cheque settling a batch an admin released by hand', async () => {
    const { listener, create } = makeListener({
      fromStep: 5,
      toStep: 7,
      status: BatchStatus.unlocked,
      unlockSource: BatchUnlockSource.manual,
    });

    await listener.onCashPaymentRecorded({
      ...payment,
      method: PaymentMethod.cheque,
    });

    const [row] = create.mock.calls[0];
    expect((row.message as { fr: string }).fr).toBe(
      "793.000 TND par chèque pour le patient Sarah (ORD-1) ont été enregistrés par l'équipe — échéance n°2.",
    );
    expect(row.metadata).toMatchObject({ fromStep: null, toStep: null });
  });

  it("still tells the doctor when resolving the admins' rows fails", async () => {
    const logError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const { listener, create, resolveSubject } = makeListener();
    resolveSubject.mockRejectedValueOnce(new Error('db down'));

    await listener.onPaymentConfirmed(payment);

    expect(create).toHaveBeenCalledTimes(1);
    logError.mockRestore();
  });

  it('appends « Motif : … » to an installment refusal', async () => {
    const { listener, create, resolveSubject } = makeListener();

    await listener.onPaymentRejected({
      ...payment,
      rejectionReason: 'Montant illisible',
    });

    expect(resolveSubject).toHaveBeenCalledWith(`installment:${PAYMENT_ID}`);
    const [row] = create.mock.calls[0];
    expect(row.type).toBe(NotificationType.payment_rejected);
    expect((row.message as { fr: string }).fr).toMatch(
      / Motif : Montant illisible$/,
    );
    expect((row.message as { en: string }).en).toMatch(
      / Reason: Montant illisible$/,
    );
    expect(row.metadata).toMatchObject({
      rejectionReason: 'Montant illisible',
    });
  });

  it('tells the doctor of a fee refusal with the reason, and closes the subject', async () => {
    const { listener, create, resolveSubject } = makeListener();
    const rejected: TreatmentFeeRejectedEvent = {
      ...fee,
      declaredAt: DECLARED_AT,
      rejectionReason: 'Mauvais RIB',
      rejectedById: 'u-admin',
    };

    await listener.onTreatmentFeeRejected(rejected);

    expect(resolveSubject).toHaveBeenCalledWith(FEE_KEY);
    const [row] = create.mock.calls[0];
    expect(row.recipientId).toBe('u-doc');
    expect(row.type).toBe(NotificationType.treatment_fee_rejected);
    expect(row.link).toBe(`/dashboard/orders/${ORDER_ID}`);
    expect((row.message as { fr: string }).fr).toMatch(/ Motif : Mauvais RIB$/);
  });

  it('names a supplemental charge by its kind and code on every fee bell', async () => {
    const child: TreatmentFeeEvent = {
      ...fee,
      orderId: 'child-1',
      orderCode: 'CASE-001-REP-01',
      orderType: OrderType.replacement,
      parentOrderId: 'case-1',
      parentOrderCode: 'CASE-001',
      amount: '143.800',
    };
    const world = makeListener();

    await world.listener.onTreatmentFeeDeclared(child);
    await world.listener.onTreatmentFeePaid({
      ...child,
      method: PaymentMethod.card,
    });
    await world.listener.onTreatmentFeeConfirmed(child);
    await world.listener.onTreatmentFeeRejected({
      ...child,
      declaredAt: DECLARED_AT,
      rejectionReason: 'Mauvais RIB',
      rejectedById: 'u-admin',
    });

    const [declared] = world.broadcastToAdmins.mock.calls[0];
    expect(declared.title).toEqual({
      en: 'Bank transfer awaiting confirmation: Replacement aligners',
      fr: "Virement en attente de confirmation : Remplacement d'aligneurs",
    });
    expect((declared.message as { fr: string }).fr).toBe(
      "Dr. Amine · patient Sarah · commande CASE-001-REP-01 — reçu de 143.800 TND téléversé pour Remplacement d'aligneurs — CASE-001-REP-01. Vérifiez et confirmez.",
    );
    expect(declared.metadata).toMatchObject({
      orderType: OrderType.replacement,
      parentOrderId: 'case-1',
      parentOrderCode: 'CASE-001',
    });

    const [paid] = world.broadcastToAdmins.mock.calls[1];
    expect(paid.title).toEqual({
      en: 'Supplemental charge paid: Replacement aligners',
      fr: "Supplément payé : Remplacement d'aligneurs",
    });
    expect((paid.message as { en: string }).en).toBe(
      'Dr. Amine · patient Sarah · order CASE-001-REP-01 — Replacement aligners — CASE-001-REP-01: 143.800 TND paid by card.',
    );

    const [confirmed] = world.create.mock.calls[0];
    expect(confirmed.title).toEqual({
      en: 'Payment confirmed: Replacement aligners',
      fr: "Paiement confirmé : Remplacement d'aligneurs",
    });
    expect(confirmed.message).toEqual({
      en: 'Your 143.800 TND payment for Replacement aligners — CASE-001-REP-01 (patient Sarah) has been confirmed.',
      fr: "Votre paiement de 143.800 TND pour Remplacement d'aligneurs — CASE-001-REP-01 (patient Sarah) a été confirmé.",
    });

    const [rejected] = world.create.mock.calls[1];
    expect(rejected.title).toEqual({
      en: 'Bank transfer rejected: Replacement aligners',
      fr: "Virement refusé : Remplacement d'aligneurs",
    });
    expect((rejected.message as { fr: string }).fr).toMatch(
      /^Votre reçu de 143\.800 TND pour Remplacement d'aligneurs — CASE-001-REP-01 \(patient Sarah\) a été refusé\./,
    );
  });

  it('keeps the treatment-fee wording on an initial case (and on legacy emitters)', async () => {
    for (const orderType of [OrderType.initial, undefined]) {
      const world = makeListener();
      await world.listener.onTreatmentFeeConfirmed({ ...fee, orderType });
      const [row] = world.create.mock.calls[0];
      expect(row.title).toEqual({
        en: 'Treatment fee confirmed',
        fr: 'Honoraires de traitement confirmés',
      });
      expect(row.metadata).not.toHaveProperty('orderType');
    }
  });

  it('closes the fee subject on a confirmation; every open one without declaredAt', async () => {
    const first = makeListener();
    await first.listener.onTreatmentFeeConfirmed(fee);
    expect(first.resolveSubject).toHaveBeenCalledWith(FEE_KEY);

    const legacy = makeListener();
    await legacy.listener.onTreatmentFeeConfirmed({
      ...fee,
      declaredAt: undefined,
    });
    expect(legacy.resolveSubject).not.toHaveBeenCalled();
    expect(legacy.resolveTreatmentFeeSubjects).toHaveBeenCalledWith(ORDER_ID);
  });
});

describe('NotificationsListener step batch unlocked (admins only)', () => {
  const unlocked = (
    source: BatchUnlockSource,
    extra: Partial<BatchUnlockedEvent> = {},
  ): BatchUnlockedEvent => ({
    batchId: 'b-2',
    quotationId: 'q-1',
    orderId: ORDER_ID,
    orderCode: 'ORD-1',
    doctorId: 'u-doc',
    doctorName: 'Dr. Amine',
    patientName: 'Sarah',
    fromStep: 5,
    toStep: 7,
    batchNumber: 2,
    source,
    installmentNumber: 2,
    ...extra,
  });

  it('a manual unlock: the admins’ item only, never the doctor nor a technician', async () => {
    const { listener, broadcastToAdmins, create } = makeListener();

    await listener.onBatchUnlocked(
      unlocked(BatchUnlockSource.manual, {
        paymentId: null,
        actorId: 'u-admin',
      }),
    );

    expect(broadcastToAdmins).toHaveBeenCalledTimes(1);
    // No per-user row at all: the doctor and the technicians get nothing.
    expect(create).not.toHaveBeenCalled();
    const [row] = broadcastToAdmins.mock.calls[0];
    expect(row.type).toBe(NotificationType.batch_unlocked);
    expect(row.title).toEqual({
      en: 'Step batch unlocked by hand',
      fr: "Lot d'étapes débloqué manuellement",
    });
    expect((row.message as { fr: string }).fr).toBe(
      "Dr. Amine · patient Sarah · commande ORD-1 — les étapes 5–7 sont prêtes à livrer. Déblocage manuel : l'échéance reste due.",
    );
    expect(row.metadata).toMatchObject({
      batchId: 'b-2',
      source: BatchUnlockSource.manual,
    });
  });

  it.each([BatchUnlockSource.payment, BatchUnlockSource.installment_cancelled])(
    'an automatic unlock (%s): the admins’ item only, the plain wording',
    async (source) => {
      const { listener, broadcastToAdmins, create } = makeListener();

      await listener.onBatchUnlocked(
        unlocked(source, { paymentId: PAYMENT_ID }),
      );

      expect(broadcastToAdmins).toHaveBeenCalledTimes(1);
      expect(create).not.toHaveBeenCalled();
      const [row] = broadcastToAdmins.mock.calls[0];
      expect(row.title).toEqual({
        en: 'Step batch unlocked',
        fr: "Lot d'étapes débloqué",
      });
      expect((row.message as { en: string }).en).toMatch(
        /steps 5–7 are ready to deliver\.$/,
      );
      expect(row.metadata).toMatchObject({ source });
    },
  );
});

describe('NotificationsListener doctor names and plan links', () => {
  it('shows the account name as stored: no « Dr Dr. », no title for a clinic', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onOrderSubmitted({
      orderId: 'o-1',
      orderCode: 'ORD-1',
      doctorId: 'u-1',
      doctorName: 'Dr. Amine Ben Ali',
      patientName: 'Sarah',
    });
    await listener.onOrderSubmitted({
      orderId: 'o-2',
      orderCode: 'ORD-2',
      doctorId: 'u-2',
      doctorName: 'SOS Dentaire',
      patientName: 'Sarah',
    });

    const [doctor] = broadcastToAdmins.mock.calls[0];
    const [clinic] = broadcastToAdmins.mock.calls[1];
    expect(doctor.message).toEqual({
      en: 'Order ORD-1 created by Dr. Amine Ben Ali for patient Sarah — ready for review.',
      fr: 'Commande ORD-1 créée par Dr. Amine Ben Ali pour le patient Sarah — prête pour examen.',
    });
    expect(clinic.message).toEqual({
      en: 'Order ORD-2 created by SOS Dentaire for patient Sarah — ready for review.',
      fr: 'Commande ORD-2 créée par SOS Dentaire pour le patient Sarah — prête pour examen.',
    });
  });

  it('opens the treatment plan tab the order page knows', async () => {
    const { listener, create } = makeListener();

    await listener.onTreatmentPlanReady({
      treatmentPlanId: 'p-1',
      orderId: 'o-1',
      orderCode: 'ORD-1',
      doctorId: 'u-1',
      patientName: 'Sarah',
    });

    const [notification] = create.mock.calls[0];
    expect(notification.link).toBe('/dashboard/orders/o-1?tab=treatment-plans');
  });
});
