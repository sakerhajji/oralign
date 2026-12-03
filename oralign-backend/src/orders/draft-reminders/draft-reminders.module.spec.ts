import { Global, Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import {
  NotificationType,
  OrderStatus,
  OrderType,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { MailService } from '../../mail/mail.service';
import { OrderNotificationService } from '../../mail/order-notification.service';
import { PrismaService } from '../../prisma/prisma.service';
import { DraftReminderSweepService } from './draft-reminder-sweep.service';
import { DAY_MS } from './draft-reminder.rules';
import { DraftRemindersModule } from './draft-reminders.module';

const NOW = new Date('2026-12-02T09:00:00.000Z');

/** Stands in for the global MailModule. */
const sendDraftReminderEmail = jest.fn(() => Promise.resolve(true));
@Global()
@Module({
  providers: [
    { provide: MailService, useValue: { sendDraftReminderEmail } },
    { provide: OrderNotificationService, useValue: {} },
  ],
  exports: [MailService, OrderNotificationService],
})
class FakeMailModule {}

/**
 * The module as AppModule mounts it, with the real event bus: a sweep's
 * claim reaches the notices listener through @OnEvent and produces the
 * e-mail and the in-app row (only Prisma and SMTP are faked).
 */
describe('DraftRemindersModule (wiring)', () => {
  it('sweep → event bus → e-mail + in-app reminder', async () => {
    const notificationCreate = jest.fn(() => Promise.resolve({ id: 'n-1' }));
    const prisma = {
      companyBillingSettings: {
        findFirst: jest.fn(() =>
          Promise.resolve({ draftReminderEnabled: true }),
        ),
      },
      dentalOrder: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([
            {
              id: 'o-1',
              orderCode: 'ORD-001',
              orderType: OrderType.initial,
              parentOrderId: null,
              status: OrderStatus.draft,
              deletedAt: null,
              updatedAt: new Date(NOW.getTime() - 4 * DAY_MS),
              draftRemindersSent: 0,
              lastDraftReminderAt: null,
              doctor: {
                id: 'u-doc',
                fullName: 'Dr Amel',
                email: 'amel@test.tn',
                preferredLanguage: 'en',
                role: UserRole.dentist,
                verificationStatus: VerificationStatus.approved,
                isActive: true,
                deletedAt: null,
                inactiveSince: null,
              },
              patient: { fullName: 'Sami B' },
              parentOrder: null,
              supplementalRequest: null,
            },
          ])
          .mockResolvedValue([]),
      },
      orderAuditLog: { groupBy: jest.fn(() => Promise.resolve([])) },
      notification: {
        findFirst: jest.fn(() => Promise.resolve(null)),
        create: notificationCreate,
      },
      $transaction: jest.fn((run: (tx: unknown) => Promise<unknown>) =>
        run({ $executeRaw: jest.fn(() => Promise.resolve(1)) }),
      ),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        EventEmitterModule.forRoot(),
        FakeMailModule,
        DraftRemindersModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();
    await moduleRef.init();

    const result = await moduleRef.get(DraftReminderSweepService).sweep(NOW);
    expect(result).toMatchObject({ enabled: true, sent: 1 });

    // The listener is async: let the bus deliver.
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(sendDraftReminderEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'amel@test.tn',
        lang: 'en',
        orderCode: 'ORD-001',
        isLast: false,
      }),
    );
    expect(notificationCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        recipientId: 'u-doc',
        type: NotificationType.order_draft_reminder,
        title: 'Your draft is waiting',
        link: '/dashboard/orders/o-1/edit',
      }) as unknown,
    });
    await moduleRef.close();
  });
});
