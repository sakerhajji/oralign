import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationType } from '@prisma/client';
import { env } from '../../common/config/env';
import { pickLang } from '../../common/i18n/lang';
import { MailService } from '../../mail/mail.service';
import {
  NotificationEvents,
  type OrderDraftReminderEvent,
} from '../../notifications/events/notification-events';
import { NotificationsService } from '../../notifications/services/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import { draftReminderKey, draftReminderNotice } from './draft-reminder.copy';

/**
 * Delivers a draft reminder once the sweep's guarded UPDATE has committed:
 * e-mail (FR/EN, to User.email) + in-app order_draft_reminder row for the
 * doctor, both pointing at the page that reopens the draft. Its own
 * listener (notifications.listener.ts belongs to the notifications
 * package), like users/activity's DoctorActivityNoticesListener.
 *
 * Idempotent: the in-app row carries the reminder's identity
 * (metadata.reminderKey = draft:<orderId>:<n>); an event delivered twice
 * finds it and sends nothing again. Never throws: each channel fails alone
 * and is only logged; the count on the draft is the record.
 */
@Injectable()
export class DraftReminderNoticesListener {
  private readonly logger = new Logger(DraftReminderNoticesListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
  ) {}

  @OnEvent(NotificationEvents.OrderDraftReminder, { async: true })
  async onDraftReminder(event: OrderDraftReminderEvent): Promise<void> {
    try {
      if (await this.alreadyDelivered(event)) return;
    } catch (error) {
      // Cannot tell: deliver (a lost reminder is worse than a rare twin).
      this.logError('lookup', event, error);
    }
    const lang = pickLang(event.preferredLanguage);
    const email = event.email.trim();
    await Promise.all([
      email
        ? this.safe('e-mail', event, () =>
            this.mail.sendDraftReminderEmail({
              to: email,
              lang,
              fullName: event.fullName,
              orderCode: event.orderCode,
              patientName: event.patientName,
              orderType: event.orderType,
              isLast: event.isLast,
              lastActivityAt: event.lastActivityAt,
              continueUrl: absolute(event.continuePath),
            }),
          )
        : Promise.resolve(),
      this.safe('in-app', event, () => this.inApp(event)),
    ]);
  }

  private async alreadyDelivered(
    event: OrderDraftReminderEvent,
  ): Promise<boolean> {
    const row = await this.prisma.notification.findFirst({
      where: {
        recipientId: event.doctorId,
        type: NotificationType.order_draft_reminder,
        metadata: {
          path: ['reminderKey'],
          equals: draftReminderKey(event.orderId, event.reminderNumber),
        },
      },
      select: { id: true },
    });
    return row !== null;
  }

  private inApp(event: OrderDraftReminderEvent) {
    const copy = draftReminderNotice({
      orderCode: event.orderCode,
      orderType: event.orderType,
      patientName: event.patientName,
      lastActivityAt: event.lastActivityAt,
      isLast: event.isLast,
    });
    return this.notifications.create({
      recipientId: event.doctorId,
      type: NotificationType.order_draft_reminder,
      title: copy.title,
      message: copy.message,
      link: event.continuePath,
      lang: pickLang(event.preferredLanguage),
      metadata: {
        reminderKey: draftReminderKey(event.orderId, event.reminderNumber),
        orderId: event.orderId,
        reminderNumber: event.reminderNumber,
      },
    });
  }

  private async safe(
    what: string,
    event: OrderDraftReminderEvent,
    run: () => Promise<unknown>,
  ): Promise<void> {
    try {
      await run();
    } catch (error) {
      this.logError(what, event, error);
    }
  }

  private logError(
    what: string,
    event: OrderDraftReminderEvent,
    error: unknown,
  ): void {
    this.logger.error(
      `Draft reminder ${what} failed for order ${event.orderId} (reminder ${event.reminderNumber}): ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/** A dashboard path as an absolute link for an e-mail. */
function absolute(path: string): string {
  return `${env.frontendUrl.replace(/\/$/, '')}${path}`;
}
