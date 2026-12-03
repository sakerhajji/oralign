import { Logger } from '@nestjs/common';
import {
  NotificationType,
  ProductionArch,
  ProductionEventType,
} from '@prisma/client';
import type { OrderNotificationService } from '../../mail/order-notification.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { NotificationsService } from '../services/notifications.service';
import type { ProductionActEvent } from '../events/notification-events';
import { NotificationsListener } from './notifications.listener';

/**
 * The admins' bell rows about a technician's production acts
 * (production.actDeclared / production.actCancelled). Own harness, like
 * notifications.listener.spec.ts: NotificationsService mocked, the case
 * read through prisma.dentalOrder.findUnique.
 */

type BroadcastArgs = Parameters<NotificationsService['broadcastToAdmins']>[0];

const PAYLOAD: ProductionActEvent = {
  orderId: 'o-1',
  declarationId: 'd-1',
  eventIds: ['e-1', 'e-2'],
  act: ProductionEventType.model_printed,
  arches: [ProductionArch.upper, ProductionArch.lower],
  stepFrom: 1,
  stepTo: 10,
  performedAt: '2026-11-28T13:30:00.000Z',
  technicianId: 'u-tech',
  technicianName: 'Amira',
};

function makeListener(
  order: unknown = {
    orderCode: 'ORD-2026-0042',
    patient: { fullName: 'Foulen' },
  },
) {
  const broadcastToAdmins = jest
    .fn<Promise<number>, [BroadcastArgs]>()
    .mockResolvedValue(2);
  const create = jest.fn().mockResolvedValue({});
  const notifications = {
    broadcastToAdmins,
    create,
  } as unknown as NotificationsService;
  const findUnique = jest.fn().mockResolvedValue(order);
  const prisma = { dentalOrder: { findUnique } } as unknown as PrismaService;
  return {
    listener: new NotificationsListener(
      notifications,
      {} as unknown as OrderNotificationService,
      prisma,
    ),
    broadcastToAdmins,
    create,
    findUnique,
  };
}

describe('NotificationsListener — lab production acts (admins)', () => {
  let errorSpy: jest.SpyInstance;
  beforeEach(() => {
    errorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });
  afterEach(() => errorSpy.mockRestore());

  it('actDeclared: ONE admin broadcast, the case sheet link, FR / EN copy, no subjectKey', async () => {
    const { listener, broadcastToAdmins, create, findUnique } = makeListener();

    await listener.onProductionActDeclared(PAYLOAD);

    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'o-1' },
      select: { orderCode: true, patient: { select: { fullName: true } } },
    });
    expect(broadcastToAdmins).toHaveBeenCalledTimes(1);
    const args = broadcastToAdmins.mock.calls[0][0];
    expect(args).toMatchObject({
      type: NotificationType.production_act_declared,
      link: '/dashboard/production/o-1',
      title: {
        fr: 'Modèles imprimés — ORD-2026-0042',
        en: 'Models printed — ORD-2026-0042',
      },
      message: {
        fr: 'Déclaré par Amira : étapes 1–10 (sup. + inf.), le 28/11/2026 à 14:30 · patient Foulen',
        en: 'Declared by Amira: steps 1–10 (upper + lower), on 28/11/2026 at 14:30 · patient Foulen',
      },
      metadata: expect.objectContaining({
        orderId: 'o-1',
        declarationId: 'd-1',
        eventIds: ['e-1', 'e-2'],
      }) as unknown,
    });
    expect(args).not.toHaveProperty('subjectKey');
    // Admins only: never a row addressed to the technician or the doctor.
    expect(create).not.toHaveBeenCalled();
  });

  it('actCancelled: ONE admin broadcast production_act_cancelled', async () => {
    const { listener, broadcastToAdmins } = makeListener();

    await listener.onProductionActCancelled({
      ...PAYLOAD,
      eventIds: ['e-2'],
      arches: [ProductionArch.lower],
      cancelledAt: '2026-11-28T14:00:00.000Z',
    });

    expect(broadcastToAdmins).toHaveBeenCalledTimes(1);
    expect(broadcastToAdmins.mock.calls[0][0]).toMatchObject({
      type: NotificationType.production_act_cancelled,
      link: '/dashboard/production/o-1',
      title: {
        fr: 'Acte annulé — ORD-2026-0042',
        en: 'Act cancelled — ORD-2026-0042',
      },
      message: {
        fr: 'Amira a annulé : Modèles imprimés — étapes 1–10 (inf.) · patient Foulen',
        en: 'Amira cancelled: Models printed — steps 1–10 (lower) · patient Foulen',
      },
      metadata: expect.objectContaining({
        cancelledAt: '2026-11-28T14:00:00.000Z',
      }) as unknown,
    });
  });

  it('a missing order: no broadcast', async () => {
    const { listener, broadcastToAdmins } = makeListener(null);
    await listener.onProductionActDeclared(PAYLOAD);
    await listener.onProductionActCancelled(PAYLOAD);
    expect(broadcastToAdmins).not.toHaveBeenCalled();
  });

  it('a throwing read or broadcast is logged, never rethrown', async () => {
    const failingRead = makeListener();
    failingRead.findUnique.mockRejectedValue(new Error('db down'));
    await expect(
      failingRead.listener.onProductionActDeclared(PAYLOAD),
    ).resolves.toBeUndefined();
    expect(failingRead.broadcastToAdmins).not.toHaveBeenCalled();

    const failingBroadcast = makeListener();
    failingBroadcast.broadcastToAdmins.mockRejectedValue(new Error('smtp'));
    await expect(
      failingBroadcast.listener.onProductionActCancelled(PAYLOAD),
    ).resolves.toBeUndefined();
    expect(errorSpy).toHaveBeenCalledTimes(2);
  });
});
