import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { env } from '../../common/config/env';
import {
  NotificationEvents,
  type OrderDraftReminderEvent,
} from '../../notifications/events/notification-events';
import { PrismaService } from '../../prisma/prisma.service';
import {
  claimDraftReminder,
  draftCandidateChunks,
  lastAuditByOrder,
  readDraftReminderSettings,
  retireAbandonedDrafts,
  type DraftCandidate,
} from './draft-reminder.repository';
import {
  abandonedCutoff,
  DAY_MS,
  draftContinuePath,
  FIRST_REMINDER_IDLE_DAYS,
  isAbandonedDraft,
  isDraftReminderSubject,
  lastDraftActivity,
  MAX_DRAFT_REMINDERS,
  nextDraftReminder,
  type DueDraftReminder,
} from './draft-reminder.rules';

// Plain timers instead of @nestjs/schedule (no new dependency), like the
// inactivity sweep and the production notice dispatcher. Each pass acts on
// DUE drafts (not on an exact instant), so a late or missed tick only
// delays a reminder by up to one interval, never skips it.
const BOOT_DELAY_MS = 3 * 60_000;
const SWEEP_INTERVAL_MS = 60 * 60_000;
const SWEEP_CHUNK = 200;

/** What one pass did (logs, specs). */
export interface DraftReminderSweepResult {
  enabled: boolean;
  /** Drafts read (the cheap pre-filter's candidates). */
  scanned: number;
  /** Reminders the rules found due. */
  due: number;
  /** Reminders claimed and handed to the notices listener. */
  sent: number;
  /** Due at read time, but the guarded claim refused (raced, edited...). */
  skipped: number;
  /** Claims that threw (logged; retried by the next pass). */
  failed: number;
  /**
   * Abandoned drafts (30 days without a change) retired for good: set to
   * the cap, no reminder, never read again.
   */
  retired: number;
}

/** A reminder planned from the read, before its claim. */
export interface PlannedReminder {
  draft: DraftCandidate;
  reminder: DueDraftReminder;
  continuePath: string;
}

/**
 * The draft reminders sweep (hourly): every live draft of an eligible
 * dentist that has not changed for 3 days gets reminder 1, for 7 days
 * reminder 2, never more (draft-reminder.rules.ts). Behind
 * CompanyBillingSettings.draftReminderEnabled (on by default). A draft
 * found abandoned (30 days without a change) is retired in the same pass
 * (retireAbandonedDrafts), so the scan stays bounded by the drafts that
 * can still be reminded.
 *
 * Idempotent and safe with several app instances: each reminder is
 * counted by ONE guarded UPDATE (claimDraftReminder) that re-checks the
 * whole rule; only the caller whose UPDATE matched emits the notice, after
 * that UPDATE committed. A crash between the claim and the delivery loses
 * that one reminder (counted, not delivered) rather than ever sending one
 * twice. DraftReminderNoticesListener delivers e-mail + in-app.
 */
@Injectable()
export class DraftReminderSweepService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(DraftReminderSweepService.name);
  private bootTimer?: NodeJS.Timeout;
  private sweepTimer?: NodeJS.Timeout;
  /** The pass in progress: a second call waits for it instead of racing it. */
  private running: Promise<DraftReminderSweepResult> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
  ) {}

  onModuleInit(): void {
    // Specs drive sweep() themselves; a live timer would hit the mocks.
    if (env.nodeEnv === 'test') return;
    this.bootTimer = setTimeout(() => this.tick(), BOOT_DELAY_MS);
    this.bootTimer.unref?.();
    this.sweepTimer = setInterval(() => this.tick(), SWEEP_INTERVAL_MS);
    this.sweepTimer.unref?.();
  }

  onModuleDestroy(): void {
    if (this.bootTimer) clearTimeout(this.bootTimer);
    if (this.sweepTimer) clearInterval(this.sweepTimer);
  }

  private tick(): void {
    this.sweep().catch((error: unknown) =>
      this.logger.error(`Draft reminders sweep failed: ${errorText(error)}`),
    );
  }

  /** Run one pass now (the timer; the specs). */
  sweep(now: Date = new Date()): Promise<DraftReminderSweepResult> {
    if (!this.running) {
      this.running = this.runPass(now).finally(() => {
        this.running = null;
      });
    }
    return this.running;
  }

  private async runPass(now: Date): Promise<DraftReminderSweepResult> {
    const settings = await readDraftReminderSettings(this.prisma);
    const result: DraftReminderSweepResult = {
      enabled: settings.enabled,
      scanned: 0,
      due: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      retired: 0,
    };
    if (!settings.enabled) return result;

    const untouchedSince = new Date(
      now.getTime() - FIRST_REMINDER_IDLE_DAYS * DAY_MS,
    );
    for await (const chunk of draftCandidateChunks(
      this.prisma,
      untouchedSince,
      SWEEP_CHUNK,
    )) {
      result.scanned += chunk.length;
      const audits = await lastAuditByOrder(
        this.prisma,
        chunk.map((draft) => draft.id),
      );
      const abandoned: string[] = [];
      for (const draft of chunk) {
        const lastAuditAt = audits.get(draft.id) ?? null;
        if (isRetirable(draft, lastAuditAt, now)) {
          abandoned.push(draft.id);
          continue;
        }
        const planned = planReminder(draft, lastAuditAt, now);
        if (!planned) continue;
        result.due += 1;
        try {
          const claimed = await claimDraftReminder(this.prisma, {
            orderId: draft.id,
            expectedSent: draft.draftRemindersSent,
            idleSince: planned.reminder.idleSince,
            gapSince: planned.reminder.gapSince,
            now,
          });
          if (!claimed) {
            result.skipped += 1;
            continue;
          }
          result.sent += 1;
          this.emit(eventOf(planned, now));
        } catch (error) {
          // One draft's failure never stops the pass; the next one retries.
          result.failed += 1;
          this.logger.error(
            `Draft reminder failed for order ${draft.id}: ${errorText(error)}`,
          );
        }
      }
      result.retired += await this.retire(abandoned, now);
    }

    if (result.sent + result.failed + result.retired > 0) {
      this.logger.log(
        `Draft reminders: ${result.scanned} scanned, ${result.sent} sent, ${result.skipped} skipped, ${result.failed} failed, ${result.retired} retired`,
      );
    }
    return result;
  }

  /**
   * Retire one chunk's abandoned drafts (one guarded UPDATE). Housekeeping:
   * a failure is logged and never stops the pass; the next pass retries.
   */
  private async retire(orderIds: string[], now: Date): Promise<number> {
    if (orderIds.length === 0) return 0;
    try {
      return await retireAbandonedDrafts(this.prisma, {
        orderIds,
        abandonedSince: abandonedCutoff(now),
      });
    } catch (error) {
      this.logger.error(
        `Retiring ${orderIds.length} abandoned draft(s) failed: ${errorText(error)}`,
      );
      return 0;
    }
  }

  private emit(payload: OrderDraftReminderEvent): void {
    try {
      this.events.emit(NotificationEvents.OrderDraftReminder, payload);
    } catch (error) {
      this.logger.error(
        `Emitting the draft reminder of order ${payload.orderId} failed: ${errorText(error)}`,
      );
    }
  }
}

/**
 * The reminder due for one candidate, or null (pure). The query already
 * filtered the subjects; the predicate runs again so the rules module
 * stays the one definition.
 */
export function planReminder(
  draft: DraftCandidate,
  lastAuditAt: Date | null,
  now: Date,
): PlannedReminder | null {
  if (!isDraftReminderSubject(draft)) return null;
  const continuePath = draftContinuePath(draft);
  if (!continuePath) return null;
  const reminder = nextDraftReminder({
    remindersSent: draft.draftRemindersSent,
    lastReminderAt: draft.lastDraftReminderAt,
    lastActivityAt: lastDraftActivity({
      updatedAt: draft.updatedAt,
      requestUpdatedAt: draft.supplementalRequest?.updatedAt ?? null,
      lastAuditAt,
    }),
    now,
  });
  return reminder ? { draft, reminder, continuePath } : null;
}

/**
 * A candidate found abandoned (pure): a reminder subject below the cap
 * whose last change (row, request, history) is more than 30 days old. The
 * sweep retires it instead of reading it again every hour.
 */
export function isRetirable(
  draft: DraftCandidate,
  lastAuditAt: Date | null,
  now: Date,
): boolean {
  if (draft.draftRemindersSent >= MAX_DRAFT_REMINDERS) return false;
  if (!isDraftReminderSubject(draft)) return false;
  const lastActivityAt = lastDraftActivity({
    updatedAt: draft.updatedAt,
    requestUpdatedAt: draft.supplementalRequest?.updatedAt ?? null,
    lastAuditAt,
  });
  return isAbandonedDraft(lastActivityAt, now);
}

function eventOf(planned: PlannedReminder, now: Date): OrderDraftReminderEvent {
  const { draft, reminder } = planned;
  return {
    orderId: draft.id,
    orderCode: draft.orderCode,
    orderType: draft.orderType,
    reminderNumber: reminder.number,
    isLast: reminder.isLast,
    doctorId: draft.doctor.id,
    fullName: draft.doctor.fullName,
    email: draft.doctor.email,
    preferredLanguage: draft.doctor.preferredLanguage,
    patientName: draft.patient.fullName,
    lastActivityAt: reminder.lastActivityAt.toISOString(),
    continuePath: planned.continuePath,
    remindedAt: now.toISOString(),
  };
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
