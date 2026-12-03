import {
  OrderStatus,
  OrderType,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { MAX_DRAFT_REMINDERS } from './draft-reminder.rules';

/**
 * The database side of the draft reminders: plain functions over a Prisma
 * client (no DI), like users/activity/doctor-activity.repository.ts.
 *
 * - reads: the candidate drafts in id-ordered chunks (keyset pagination,
 *   one indexed query per chunk), then their last history row (one
 *   groupBy per chunk). The rules decide which are due;
 * - the claim: ONE guarded UPDATE per reminder that re-checks everything
 *   (still a live draft, the count it was read with, nothing changed
 *   since the idle cut-off, the doctor still eligible, the switch still
 *   on) and bumps the count. Several app instances, or a pass that
 *   overlaps the next one, can only ever claim a reminder once: the row
 *   lock serialises them and the loser's re-evaluated WHERE no longer
 *   matches (draftRemindersSent moved);
 * - the retirement: ONE guarded UPDATE per chunk that sets the drafts
 *   found abandoned (30 days without a change) to the cap, no reminder,
 *   so the hourly pre-filter only ever reads drafts that can still be
 *   reminded and its cost does not grow with every abandoned draft.
 *
 * The claim is RAW SQL on purpose: Prisma's @updatedAt would stamp
 * DentalOrder.updatedAt on any client update, and a reminder must never
 * look like an edit (it would restart the idle clock it is measured on).
 * Timestamps are bound as parameters (the app clock), never compared with
 * the DB's now(), and enum values stay SQL literals (conventions of
 * production/notifications/admin-digest.store.ts).
 */

type DraftDb = Pick<
  Prisma.TransactionClient,
  'dentalOrder' | 'orderAuditLog' | 'companyBillingSettings'
>;

/** The switch (CompanyBillingSettings, the active row). */
export interface DraftReminderSettings {
  enabled: boolean;
}

/**
 * The active settings row's switch. No row yet = the schema default: on
 * (the owner asked for the reminders from day one).
 */
export async function readDraftReminderSettings(
  db: Pick<DraftDb, 'companyBillingSettings'>,
): Promise<DraftReminderSettings> {
  const row = await db.companyBillingSettings.findFirst({
    where: { isActive: true },
    orderBy: { updatedAt: 'desc' },
    select: { draftReminderEnabled: true },
  });
  return { enabled: row?.draftReminderEnabled ?? true };
}

/**
 * Who may be reminded (draft-reminder.rules.ts isDraftReminderSubject, as
 * a where): a live draft below the cap, of an approved, active, live, not
 * dormant dentist, that is an initial case or a request of a live case.
 */
export const DRAFT_REMINDER_SUBJECT_WHERE = {
  status: OrderStatus.draft,
  deletedAt: null,
  draftRemindersSent: { lt: MAX_DRAFT_REMINDERS },
  doctor: {
    is: {
      role: UserRole.dentist,
      verificationStatus: VerificationStatus.approved,
      isActive: true,
      deletedAt: null,
      inactiveSince: null,
    },
  },
  OR: [
    { orderType: OrderType.initial },
    { parentOrderId: { not: null }, parentOrder: { is: { deletedAt: null } } },
  ],
} satisfies Prisma.DentalOrderWhereInput;

/** A candidate draft with everything the rules and the notice need. */
export const DRAFT_CANDIDATE_SELECT = {
  id: true,
  orderCode: true,
  orderType: true,
  parentOrderId: true,
  status: true,
  deletedAt: true,
  updatedAt: true,
  draftRemindersSent: true,
  lastDraftReminderAt: true,
  doctor: {
    select: {
      id: true,
      fullName: true,
      email: true,
      preferredLanguage: true,
      role: true,
      verificationStatus: true,
      isActive: true,
      deletedAt: true,
      inactiveSince: true,
    },
  },
  patient: { select: { fullName: true } },
  parentOrder: { select: { deletedAt: true } },
  supplementalRequest: { select: { updatedAt: true } },
} satisfies Prisma.DentalOrderSelect;

export type DraftCandidate = Prisma.DentalOrderGetPayload<{
  select: typeof DRAFT_CANDIDATE_SELECT;
}>;

/**
 * The subjects whose order row has not changed since `untouchedSince`
 * (the FIRST reminder's cut-off), in id-ordered chunks. A cheap and safe
 * pre-filter: a draft's last change is never before its own updatedAt, so
 * a row changed after the cut-off can never be due. Served by the
 * (status, draftRemindersSent, updatedAt) index.
 */
export async function* draftCandidateChunks(
  db: Pick<DraftDb, 'dentalOrder'>,
  untouchedSince: Date,
  chunkSize: number,
): AsyncGenerator<DraftCandidate[]> {
  let cursor: string | null = null;
  for (;;) {
    const rows: DraftCandidate[] = await db.dentalOrder.findMany({
      where: {
        ...DRAFT_REMINDER_SUBJECT_WHERE,
        updatedAt: { lte: untouchedSince },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: chunkSize,
      select: DRAFT_CANDIDATE_SELECT,
    });
    if (rows.length === 0) return;
    yield rows;
    if (rows.length < chunkSize) return;
    cursor = rows[rows.length - 1].id;
  }
}

/** The latest history row of each order, in one query (absent = none). */
export async function lastAuditByOrder(
  db: Pick<DraftDb, 'orderAuditLog'>,
  orderIds: readonly string[],
): Promise<Map<string, Date>> {
  const result = new Map<string, Date>();
  if (orderIds.length === 0) return result;
  const groups = await db.orderAuditLog.groupBy({
    by: ['orderId'],
    where: { orderId: { in: [...orderIds] } },
    _max: { createdAt: true },
  });
  for (const group of groups) {
    if (group._max.createdAt) result.set(group.orderId, group._max.createdAt);
  }
  return result;
}

/** What one claim needs: the reminder as planned from the read. */
export interface DraftReminderClaim {
  orderId: string;
  /** draftRemindersSent as read: the compare-and-set value. */
  expectedSent: number;
  /** Nothing may have changed after this instant (now - idle days). */
  idleSince: Date;
  /** The previous reminder must be at or before this; null = first reminder. */
  gapSince: Date | null;
  now: Date;
}

/**
 * The claim: one guarded UPDATE that re-checks the whole rule against the
 * committed state and counts the reminder (draftRemindersSent + 1,
 * lastDraftReminderAt = now), leaving updatedAt alone. true = this caller
 * owns the reminder and must deliver it; false = someone else did, or the
 * draft no longer qualifies (edited, submitted, archived, doctor
 * blocked / dormant, switch off...). Runs in its own short transaction
 * (PrismaService exposes raw SQL only through $transaction): the caller
 * emits the notice once it has committed.
 */
export async function claimDraftReminder(
  prisma: Pick<PrismaService, '$transaction'>,
  claim: DraftReminderClaim,
): Promise<boolean> {
  // The 2nd reminder only: the 1st must be old enough (rules: 4 days).
  const gapCheck = claim.gapSince
    ? Prisma.sql`AND (o."lastDraftReminderAt" IS NULL OR o."lastDraftReminderAt" <= ${claim.gapSince})`
    : Prisma.empty;
  const count = await prisma.$transaction(
    (tx) => tx.$executeRaw`
    UPDATE "DentalOrder" AS o
    SET "draftRemindersSent" = o."draftRemindersSent" + 1,
        "lastDraftReminderAt" = ${claim.now}
    WHERE o."id" = ${claim.orderId}
      AND o."status" = 'draft'
      AND o."deletedAt" IS NULL
      AND o."draftRemindersSent" = ${claim.expectedSent}
      AND o."draftRemindersSent" < ${MAX_DRAFT_REMINDERS}
      ${gapCheck}
      AND o."updatedAt" <= ${claim.idleSince}
      AND NOT EXISTS (
        SELECT 1 FROM "OrderAuditLog" l
        WHERE l."orderId" = o."id" AND l."createdAt" > ${claim.idleSince}
      )
      AND NOT EXISTS (
        SELECT 1 FROM "SupplementalOrderRequest" r
        WHERE r."orderId" = o."id" AND r."updatedAt" > ${claim.idleSince}
      )
      AND EXISTS (
        SELECT 1 FROM "User" u
        WHERE u."id" = o."doctorId"
          AND u."role" = 'dentist'
          AND u."verificationStatus" = 'approved'
          AND u."isActive" = true
          AND u."deletedAt" IS NULL
          AND u."inactiveSince" IS NULL
      )
      AND (
        o."orderType" = 'initial'
        OR EXISTS (
          SELECT 1 FROM "DentalOrder" p
          WHERE p."id" = o."parentOrderId" AND p."deletedAt" IS NULL
        )
      )
      AND COALESCE((
        SELECT s."draftReminderEnabled" FROM "CompanyBillingSettings" s
        WHERE s."isActive" = true
        ORDER BY s."updatedAt" DESC
        LIMIT 1
      ), true)`,
  );
  return count === 1;
}

/**
 * Retire drafts found abandoned (draft-reminder.rules.ts isAbandonedDraft):
 * ONE guarded UPDATE that sets their count to the cap WITHOUT a reminder,
 * so the sweep's pre-filter (draftRemindersSent < cap, served by the
 * (status, draftRemindersSent, updatedAt) index) never reads them again.
 * Re-checks against the committed state that nothing changed since
 * `abandonedSince` (the row, the history, the supplemental request): a
 * draft the doctor touched meanwhile is left alone. Raw SQL for the same
 * reason as the claim: updatedAt must not move. lastDraftReminderAt is
 * left as it is (null when none was ever sent). Returns how many it
 * retired.
 */
export async function retireAbandonedDrafts(
  prisma: Pick<PrismaService, '$transaction'>,
  args: { orderIds: readonly string[]; abandonedSince: Date },
): Promise<number> {
  if (args.orderIds.length === 0) return 0;
  return prisma.$transaction(
    (tx) => tx.$executeRaw`
    UPDATE "DentalOrder" AS o
    SET "draftRemindersSent" = ${MAX_DRAFT_REMINDERS}
    WHERE o."id" IN (${Prisma.join([...args.orderIds])})
      AND o."status" = 'draft'
      AND o."draftRemindersSent" < ${MAX_DRAFT_REMINDERS}
      AND o."updatedAt" < ${args.abandonedSince}
      AND NOT EXISTS (
        SELECT 1 FROM "OrderAuditLog" l
        WHERE l."orderId" = o."id" AND l."createdAt" >= ${args.abandonedSince}
      )
      AND NOT EXISTS (
        SELECT 1 FROM "SupplementalOrderRequest" r
        WHERE r."orderId" = o."id" AND r."updatedAt" >= ${args.abandonedSince}
      )`,
  );
}
