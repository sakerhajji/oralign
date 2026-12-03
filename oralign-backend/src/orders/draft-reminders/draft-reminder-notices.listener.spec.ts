import { NotificationType, OrderType } from '@prisma/client';
import type { MailService } from '../../mail/mail.service';
import type { OrderDraftReminderEvent } from '../../notifications/events/notification-events';
import type { NotificationsService } from '../../notifications/services/notifications.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { DraftReminderNoticesListener } from './draft-reminder-notices.listener';
import { draftReminderNotice } from './draft-reminder.copy';

const event = (
  over: Partial<OrderDraftReminderEvent> = {},
): OrderDraftReminderEvent => ({
  orderId: 'o-1',
  orderCode: 'ORD-001',
  orderType: OrderType.initial,
  reminderNumber: 1,
  isLast: false,
  doctorId: 'u-doc',
  fullName: 'Dr Amel',
  email: ' amel@test.tn ',
  preferredLanguage: 'fr',
  patientName: 'Sami B',
  lastActivityAt: '2026-11-28T10:00:00.000Z',
  continuePath: '/dashboard/orders/o-1/edit',
  remindedAt: '2026-12-02T09:00:00.000Z',
  ...over,
});

function make(
  input: {
    existing?: boolean;
    lookupFails?: boolean;
    mailFails?: boolean;
    inAppFails?: boolean;
  } = {},
) {
  const findFirst = jest.fn(() =>
    input.lookupFails
      ? Promise.reject(new Error('db down'))
      : Promise.resolve(input.existing ? { id: 'n-1' } : null),
  );
  const create = jest.fn(() =>
    input.inAppFails
      ? Promise.reject(new Error('insert failed'))
      : Promise.resolve({ id: 'n-2' }),
  );
  const sendDraftReminderEmail = jest.fn(() =>
    input.mailFails
      ? Promise.reject(new Error('SMTP 421'))
      : Promise.resolve(true),
  );
  const listener = new DraftReminderNoticesListener(
    { notification: { findFirst } } as unknown as PrismaService,
    { create } as unknown as NotificationsService,
    { sendDraftReminderEmail } as unknown as MailService,
  );
  return { listener, findFirst, create, sendDraftReminderEmail };
}

describe('DraftReminderNoticesListener', () => {
  it('sends the e-mail and the in-app row, both pointing at the draft', async () => {
    const { listener, create, sendDraftReminderEmail, findFirst } = make();

    await listener.onDraftReminder(event());

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        recipientId: 'u-doc',
        type: NotificationType.order_draft_reminder,
        metadata: { path: ['reminderKey'], equals: 'draft:o-1:1' },
      },
      select: { id: true },
    });
    expect(sendDraftReminderEmail).toHaveBeenCalledWith({
      to: 'amel@test.tn',
      lang: 'fr',
      fullName: 'Dr Amel',
      orderCode: 'ORD-001',
      patientName: 'Sami B',
      orderType: OrderType.initial,
      isLast: false,
      lastActivityAt: '2026-11-28T10:00:00.000Z',
      continueUrl: expect.stringMatching(
        /^https?:\/\/[^/]+.*\/dashboard\/orders\/o-1\/edit$/,
      ) as unknown as string,
    });
    const copy = draftReminderNotice({
      orderCode: 'ORD-001',
      orderType: OrderType.initial,
      patientName: 'Sami B',
      lastActivityAt: '2026-11-28T10:00:00.000Z',
      isLast: false,
    });
    expect(create).toHaveBeenCalledWith({
      recipientId: 'u-doc',
      type: NotificationType.order_draft_reminder,
      title: copy.title,
      message: copy.message,
      link: '/dashboard/orders/o-1/edit',
      lang: 'fr',
      metadata: {
        reminderKey: 'draft:o-1:1',
        orderId: 'o-1',
        reminderNumber: 1,
      },
    });
  });

  it('an event delivered twice sends nothing the second time', async () => {
    const { listener, create, sendDraftReminderEmail } = make({
      existing: true,
    });
    await listener.onDraftReminder(event());
    expect(create).not.toHaveBeenCalled();
    expect(sendDraftReminderEmail).not.toHaveBeenCalled();
  });

  it('a failed lookup still delivers (a lost reminder is worse than a rare twin)', async () => {
    const { listener, create, sendDraftReminderEmail } = make({
      lookupFails: true,
    });
    await expect(listener.onDraftReminder(event())).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledTimes(1);
    expect(sendDraftReminderEmail).toHaveBeenCalledTimes(1);
  });

  it('no e-mail address: in-app only', async () => {
    const { listener, create, sendDraftReminderEmail } = make();
    await listener.onDraftReminder(event({ email: '   ' }));
    expect(sendDraftReminderEmail).not.toHaveBeenCalled();
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('each channel fails alone and the listener never throws', async () => {
    const mailDown = make({ mailFails: true });
    await expect(
      mailDown.listener.onDraftReminder(event()),
    ).resolves.toBeUndefined();
    expect(mailDown.create).toHaveBeenCalledTimes(1);

    const bellDown = make({ inAppFails: true });
    await expect(
      bellDown.listener.onDraftReminder(event()),
    ).resolves.toBeUndefined();
    expect(bellDown.sendDraftReminderEmail).toHaveBeenCalledTimes(1);
  });

  it('English for an English-speaking doctor; the 2nd reminder says it is the last', async () => {
    const { listener, create, sendDraftReminderEmail } = make();
    await listener.onDraftReminder(
      event({ preferredLanguage: 'en', reminderNumber: 2, isLast: true }),
    );
    expect(sendDraftReminderEmail).toHaveBeenCalledWith(
      expect.objectContaining({ lang: 'en', isLast: true }),
    );
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        lang: 'en',
        metadata: expect.objectContaining({
          reminderKey: 'draft:o-1:2',
        }) as unknown,
      }),
    );
  });
});

describe('draft reminder in-app copy', () => {
  it('names the case, the patient and the last change (Tunis day), FR and EN', () => {
    const copy = draftReminderNotice({
      orderCode: 'ORD-001',
      orderType: OrderType.initial,
      patientName: 'Sami B',
      // 23:30 UTC on Nov 30 is already Dec 1 in Tunis.
      lastActivityAt: '2026-11-30T23:30:00.000Z',
      isLast: false,
    });
    expect(copy.title).toEqual({
      en: 'Your draft is waiting',
      fr: 'Votre brouillon vous attend',
    });
    expect(copy.message.fr).toBe(
      'Le cas de Sami B (ORD-001) est toujours en brouillon, sans modification depuis le 1 décembre 2026. Reprenez-le pour l’envoyer à l’équipe Oralign.',
    );
    expect(copy.message.en).toBe(
      'Your case for Sami B (ORD-001) is still a draft, unchanged since 1 December 2026. Pick it up to send it to the Oralign team.',
    );
  });

  it('a supplemental request reads as a request; the last reminder says so', () => {
    const copy = draftReminderNotice({
      orderCode: 'ORD-001-R01',
      orderType: OrderType.replacement,
      patientName: 'Sami B',
      lastActivityAt: '2026-11-25T10:00:00.000Z',
      isLast: true,
    });
    expect(copy.title.fr).toBe('Dernier rappel : votre brouillon vous attend');
    expect(copy.title.en).toBe('Last reminder: your draft is waiting');
    expect(copy.message.fr).toBe(
      'Votre demande « aligneurs de remplacement » pour Sami B (ORD-001-R01) est toujours en brouillon, sans modification depuis le 25 novembre 2026. Reprenez-la pour l’envoyer à l’équipe Oralign. C’est le dernier rappel.',
    );
    expect(copy.message.en).toContain(
      'Your "replacement aligners" request for Sami B (ORD-001-R01) is still a draft',
    );
    expect(copy.message.en).toMatch(/This is the last reminder\.$/);
  });
});
