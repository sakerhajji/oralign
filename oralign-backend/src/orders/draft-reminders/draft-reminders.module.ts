import { Module } from '@nestjs/common';
import { NotificationsModule } from '../../notifications/notification.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { DraftReminderNoticesListener } from './draft-reminder-notices.listener';
import { DraftReminderSweepService } from './draft-reminder-sweep.service';

/**
 * Draft reminders (owner's request 2026-12): the hourly sweep that counts a
 * "continue your draft" reminder on drafts left untouched for 3, then 7
 * days (at most 2 per draft), and its notices listener (e-mail through the
 * global MailModule, in-app through the exported NotificationsService).
 * Behind CompanyBillingSettings.draftReminderEnabled, saved and journaled
 * by the billing settings (quotations package).
 *
 * Registered in AppModule. Imports nothing from OrderModule: the rules and
 * the repository are plain functions over Prisma, so there is no cycle.
 * Exposes no route.
 */
@Module({
  imports: [PrismaModule, NotificationsModule],
  providers: [DraftReminderSweepService, DraftReminderNoticesListener],
})
export class DraftRemindersModule {}
