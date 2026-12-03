import { ProductionArch, ProductionEventType } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ProductionActEvent } from '../events/notification-events';
import {
  actCancelledNotice,
  actDeclaredNotice,
  loadActOrder,
  productionCaseLink,
} from './production-act-notices';

const { upper, lower } = ProductionArch;

const DECLARED: ProductionActEvent = {
  orderId: 'o-1',
  declarationId: 'd-1',
  eventIds: ['e-1', 'e-2'],
  act: ProductionEventType.aligner_thermoformed,
  arches: [upper, lower],
  stepFrom: 1,
  stepTo: 10,
  // 14:30 on the Tunis clock.
  performedAt: '2026-11-28T13:30:00.000Z',
  technicianId: 'u-tech',
  technicianName: 'Amira Ben Ali',
};

const ORDER = { orderCode: 'ORD-2026-0042', patientName: 'Foulen Ben Foulen' };

describe('actDeclaredNotice', () => {
  it('both arches, a range: the exact FR / EN copy', () => {
    const notice = actDeclaredNotice(DECLARED, ORDER);
    expect(notice.title).toEqual({
      fr: 'Aligneurs thermoformés — ORD-2026-0042',
      en: 'Aligners thermoformed — ORD-2026-0042',
    });
    expect(notice.message).toEqual({
      fr: 'Déclaré par Amira Ben Ali : étapes 1–10 (sup. + inf.), le 28/11/2026 à 14:30 · patient Foulen Ben Foulen',
      en: 'Declared by Amira Ben Ali: steps 1–10 (upper + lower), on 28/11/2026 at 14:30 · patient Foulen Ben Foulen',
    });
  });

  it('one arch, one step, no patient name, no technician name', () => {
    const notice = actDeclaredNotice(
      {
        ...DECLARED,
        act: ProductionEventType.model_printed,
        arches: [lower],
        stepFrom: 5,
        stepTo: 5,
        technicianName: null,
      },
      { orderCode: 'ORD-7', patientName: null },
    );
    expect(notice.title).toEqual({
      fr: 'Modèles imprimés — ORD-7',
      en: 'Models printed — ORD-7',
    });
    expect(notice.message).toEqual({
      fr: 'Déclaré par Technicienne : étape 5 (inf.), le 28/11/2026 à 14:30',
      en: 'Declared by Technician: step 5 (lower), on 28/11/2026 at 14:30',
    });
  });

  it('metadata: the act, the case and who, never a note', () => {
    expect(actDeclaredNotice(DECLARED, ORDER).metadata).toEqual({
      orderId: 'o-1',
      orderCode: 'ORD-2026-0042',
      patientName: 'Foulen Ben Foulen',
      declarationId: 'd-1',
      eventIds: ['e-1', 'e-2'],
      act: ProductionEventType.aligner_thermoformed,
      arches: [upper, lower],
      stepFrom: 1,
      stepTo: 10,
      performedAt: '2026-11-28T13:30:00.000Z',
      technicianId: 'u-tech',
      technicianName: 'Amira Ben Ali',
    });
  });
});

describe('actCancelledNotice', () => {
  const CANCELLED: ProductionActEvent = {
    ...DECLARED,
    act: ProductionEventType.aligner_cut,
    eventIds: ['e-2'],
    arches: [lower],
    stepFrom: 5,
    stepTo: 5,
    cancelledAt: '2026-11-28T14:00:00.000Z',
  };

  it('the exact FR / EN copy: who cancelled what', () => {
    const notice = actCancelledNotice(CANCELLED, ORDER);
    expect(notice.title).toEqual({
      fr: 'Acte annulé — ORD-2026-0042',
      en: 'Act cancelled — ORD-2026-0042',
    });
    expect(notice.message).toEqual({
      fr: 'Amira Ben Ali a annulé : Aligneurs découpés — étape 5 (inf.) · patient Foulen Ben Foulen',
      en: 'Amira Ben Ali cancelled: Aligners cut — step 5 (lower) · patient Foulen Ben Foulen',
    });
  });

  it('without a patient name the tail is left out', () => {
    const notice = actCancelledNotice(CANCELLED, {
      orderCode: 'ORD-7',
      patientName: null,
    });
    expect(notice.message.fr).toBe(
      'Amira Ben Ali a annulé : Aligneurs découpés — étape 5 (inf.)',
    );
  });

  it('metadata: the declared keys + cancelledAt', () => {
    expect(actCancelledNotice(CANCELLED, ORDER).metadata).toEqual({
      orderId: 'o-1',
      orderCode: 'ORD-2026-0042',
      patientName: 'Foulen Ben Foulen',
      declarationId: 'd-1',
      eventIds: ['e-2'],
      act: ProductionEventType.aligner_cut,
      arches: [lower],
      stepFrom: 5,
      stepTo: 5,
      performedAt: '2026-11-28T13:30:00.000Z',
      technicianId: 'u-tech',
      technicianName: 'Amira Ben Ali',
      cancelledAt: '2026-11-28T14:00:00.000Z',
    });
  });
});

describe('productionCaseLink', () => {
  it('is the admin case sheet of the lab production screens', () => {
    expect(productionCaseLink('o-1')).toBe('/dashboard/production/o-1');
  });
});

describe('loadActOrder', () => {
  const prismaWith = (row: unknown) => {
    const findUnique = jest.fn().mockResolvedValue(row);
    return {
      findUnique,
      prisma: { dentalOrder: { findUnique } } as unknown as Pick<
        PrismaService,
        'dentalOrder'
      >,
    };
  };

  it('one call: the order code and the trimmed patient name', async () => {
    const { prisma, findUnique } = prismaWith({
      orderCode: 'ORD-1',
      patient: { fullName: '  Foulen  ' },
    });
    await expect(loadActOrder(prisma, 'o-1')).resolves.toEqual({
      orderCode: 'ORD-1',
      patientName: 'Foulen',
    });
    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'o-1' },
      select: { orderCode: true, patient: { select: { fullName: true } } },
    });
  });

  it('a blank patient name is null', async () => {
    const { prisma } = prismaWith({
      orderCode: 'ORD-1',
      patient: { fullName: '   ' },
    });
    await expect(loadActOrder(prisma, 'o-1')).resolves.toEqual({
      orderCode: 'ORD-1',
      patientName: null,
    });
  });

  it('null when the order is gone', async () => {
    const { prisma } = prismaWith(null);
    await expect(loadActOrder(prisma, 'o-404')).resolves.toBeNull();
  });
});
