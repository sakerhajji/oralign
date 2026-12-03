import { Injectable } from '@nestjs/common';
import { Prisma, ProductionNoticeStatus } from '@prisma/client';
import { ADMIN_ROLES } from '../../common/access/caller';
import { PrismaService } from '../../prisma/prisma.service';
import {
  NOTICE_MAX_ATTEMPTS,
  NOTICE_SENDING_STALE_MS,
  NOTICE_SWEEP_BATCH,
  type NoticeSkipReason,
} from '../production.constants';

/**
 * Every database access of the ADMINS' digest dispatcher
 * (ProductionAdminDigest: the grouped e-mail of a technician's acts on one
 * case), so the dispatcher reads as the outbox algorithm and its spec
 * needs no Prisma. Same conventions as production-notice.store.ts:
 *
 * - timestamps are the APP clock, bound as parameters (`now` comes from
 *   the caller): the columns are `timestamp(3)` without zone, and the DB's
 *   now() is timestamptz, so comparing with it would shift by the session
 *   TimeZone (1 h in Africa/Tunis);
 * - enum values stay SQL literals: a text parameter against an enum column
 *   raises "operator does not exist";
 * - PrismaService exposes no $queryRaw: the raw claim runs through
 *   $transaction, and a transaction never spans a send.
 *
 * A row leaves `pending` once (the claim) and never returns to it: the
 * partial unique index "ProductionAdminDigest_open_order_key" (one open
 * window per order, migration 20261128000001_production_admin_notices)
 * relies on it.
 */

/** A claimed digest and the case it names, in ONE call. */
const CLAIMED_DIGEST_SELECT = {
  id: true,
  orderId: true,
  eventIds: true,
  sentToIds: true,
  attempts: true,
  order: {
    select: { orderCode: true, patient: { select: { fullName: true } } },
  },
} satisfies Prisma.ProductionAdminDigestSelect;

export type ClaimedDigest = Prisma.ProductionAdminDigestGetPayload<{
  select: typeof CLAIMED_DIGEST_SELECT;
}>;

/** What a digest line prints. No note, no cancel reason. */
const DIGEST_EVENT_SELECT = {
  id: true,
  declarationId: true,
  type: true,
  arch: true,
  stepFrom: true,
  stepTo: true,
  performedAt: true,
  createdAt: true,
  createdByName: true,
  cancelledAt: true,
} satisfies Prisma.ProductionEventSelect;

export type DigestEventRow = Prisma.ProductionEventGetPayload<{
  select: typeof DIGEST_EVENT_SELECT;
}>;

/** A recipient, resolved at SEND time. */
const DIGEST_ADMIN_SELECT = {
  id: true,
  email: true,
  fullName: true,
  preferredLanguage: true,
} satisfies Prisma.UserSelect;

export type DigestAdmin = Prisma.UserGetPayload<{
  select: typeof DIGEST_ADMIN_SELECT;
}>;

export interface ClaimedDigestBatch {
  digests: ClaimedDigest[];
  events: ReadonlyMap<string, DigestEventRow>;
  /** Active admins + super_admins, by id. Loaded once per pass. */
  admins: DigestAdmin[];
}

/** A digest the stale recovery just put back to `failed`. */
export interface RecoveredDigest {
  id: string;
  orderId: string;
  attempts: number;
}

@Injectable()
export class ProductionAdminDigestStore {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One transaction, two statements (ProductionNoticeStore.claimDue on
   * this table):
   *   1. rows still `sending` long after their claim were lost with their
   *      process: `failed`, one attempt spent, `interrupted`. RETURNING
   *      tells which of them just ran out of attempts (`exhausted`);
   *   2. the claim: due `pending` / `failed` rows → `sending`, in one
   *      conditional UPDATE with SKIP LOCKED, so several instances never
   *      claim (or mail) the same row, and a declare transaction that is
   *      appending to a pending row is skipped until the next sweep.
   */
  async claimDue(
    now: Date,
  ): Promise<{ claimedIds: string[]; exhausted: RecoveredDigest[] }> {
    const staleBefore = new Date(now.getTime() - NOTICE_SENDING_STALE_MS);
    return this.prisma.$transaction(async (tx) => {
      const recovered = await tx.$queryRaw<RecoveredDigest[]>`
        UPDATE "ProductionAdminDigest"
        SET status = 'failed',
            attempts = attempts + 1,
            "lastError" = 'interrupted',
            "updatedAt" = ${now}
        WHERE status = 'sending'
          AND id IN (
            SELECT id FROM "ProductionAdminDigest"
            WHERE status = 'sending' AND "updatedAt" < ${staleBefore}
            ORDER BY id
            FOR UPDATE SKIP LOCKED
          )
        RETURNING id, "orderId", attempts`;
      const claimed = await tx.$queryRaw<Array<{ id: string }>>`
        UPDATE "ProductionAdminDigest" SET status = 'sending', "updatedAt" = ${now}
        WHERE id IN (
          SELECT id FROM "ProductionAdminDigest"
          WHERE status IN ('pending', 'failed')
            AND "notBefore" <= ${now}
            AND attempts < ${NOTICE_MAX_ATTEMPTS}
          ORDER BY "notBefore", id
          LIMIT ${NOTICE_SWEEP_BATCH}
          FOR UPDATE SKIP LOCKED
        )
        RETURNING id`;
      return {
        claimedIds: claimed.map((row) => row.id),
        exhausted: recovered.filter(
          (row) => row.attempts >= NOTICE_MAX_ATTEMPTS,
        ),
      };
    });
  }

  /**
   * The claimed rows with everything the mail needs, whatever their
   * number: the digests (+ order + patient), their events, and the
   * recipients. Three calls (five statements), one after the other.
   */
  async loadClaimed(ids: readonly string[]): Promise<ClaimedDigestBatch> {
    const digests = await this.prisma.productionAdminDigest.findMany({
      where: { id: { in: [...ids] } },
      select: CLAIMED_DIGEST_SELECT,
      // The claim's order: the longest-waiting first.
      orderBy: [{ notBefore: 'asc' }, { id: 'asc' }],
    });
    const eventIds = [...new Set(digests.flatMap((d) => d.eventIds))];
    const events = eventIds.length
      ? await this.prisma.productionEvent.findMany({
          where: { id: { in: eventIds } },
          select: DIGEST_EVENT_SELECT,
        })
      : [];
    // Same audience as NotificationsService.broadcastToAdmins.
    const admins = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        role: { in: [...ADMIN_ROLES] },
      },
      select: DIGEST_ADMIN_SELECT,
      orderBy: { id: 'asc' },
    });
    return {
      digests,
      events: new Map(events.map((event) => [event.id, event])),
      admins,
    };
  }

  /**
   * SMTP accepted this admin's copy: a retry must never mail them again.
   * Not guarded on `sending` on purpose: the mail went out.
   */
  async markRecipientSent(id: string, userId: string): Promise<void> {
    await this.prisma.productionAdminDigest.updateMany({
      where: { id },
      data: { sentToIds: { push: userId } },
    });
  }

  /** Every current recipient has it. Unguarded (same reason). */
  async markSent(id: string, now: Date): Promise<void> {
    await this.prisma.productionAdminDigest.updateMany({
      where: { id },
      data: {
        status: ProductionNoticeStatus.sent,
        sentAt: now,
        skipReason: null,
      },
    });
  }

  /** Final without a (further) mail. Guarded on our own claim. */
  async markSkipped(id: string, reason: NoticeSkipReason): Promise<boolean> {
    return this.updateClaimed(id, {
      status: ProductionNoticeStatus.skipped,
      skipReason: reason,
    });
  }

  /** A failed attempt (final when `attempts` reached NOTICE_MAX_ATTEMPTS). */
  async markFailed(
    id: string,
    failure: { attempts: number; lastError: string; notBefore: Date },
  ): Promise<boolean> {
    return this.updateClaimed(id, {
      status: ProductionNoticeStatus.failed,
      attempts: failure.attempts,
      lastError: failure.lastError,
      notBefore: failure.notBefore,
    });
  }

  /**
   * Only while the row is still ours (`sending`): a stale recovery by
   * another instance may have taken it back meanwhile. true = written.
   */
  private async updateClaimed(
    id: string,
    data: Prisma.ProductionAdminDigestUpdateManyMutationInput,
  ): Promise<boolean> {
    const { count } = await this.prisma.productionAdminDigest.updateMany({
      where: { id, status: ProductionNoticeStatus.sending },
      data,
    });
    return count > 0;
  }
}
