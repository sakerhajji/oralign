import {
  OrderStatus,
  OrderType,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  claimDraftReminder,
  DRAFT_REMINDER_SUBJECT_WHERE,
  lastAuditByOrder,
  readDraftReminderSettings,
} from './draft-reminder.repository';
import { DAY_MS, MAX_DRAFT_REMINDERS } from './draft-reminder.rules';

const NOW = new Date('2026-12-02T09:00:00.000Z');
const daysBefore = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

/** Runs the claim against a recording $executeRaw; returns the SQL text and values. */
async function runClaim(
  count: number,
  gapSince: Date | null,
): Promise<{ claimed: boolean; sql: string; values: unknown[] }> {
  let sql = '';
  let values: unknown[] = [];
  const executeRaw = jest.fn(
    (strings: TemplateStringsArray, ...rest: unknown[]) => {
      sql = strings.join('?').replace(/\s+/g, ' ');
      values = rest;
      return Promise.resolve(count);
    },
  );
  const prisma = {
    $transaction: jest.fn((run: (tx: unknown) => Promise<unknown>) =>
      run({ $executeRaw: executeRaw }),
    ),
  };
  const claimed = await claimDraftReminder(
    prisma as unknown as Pick<PrismaService, '$transaction'>,
    {
      orderId: 'o-1',
      expectedSent: gapSince ? 1 : 0,
      idleSince: daysBefore(gapSince ? 7 : 3),
      gapSince,
      now: NOW,
    },
  );
  expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  return { claimed, sql, values };
}

describe('draft reminders repository: the guarded claim', () => {
  it('one UPDATE that bumps the count and stamps the reminder, never updatedAt', async () => {
    const { claimed, sql, values } = await runClaim(1, null);
    expect(claimed).toBe(true);
    expect(sql).toContain(
      'SET "draftRemindersSent" = o."draftRemindersSent" + 1, "lastDraftReminderAt" = ?',
    );
    // A reminder is not an edit: the idle clock is never restarted.
    const setClause = sql.slice(sql.indexOf(' SET '), sql.indexOf(' WHERE '));
    expect(setClause).not.toContain('updatedAt');
    expect(values[0]).toEqual(NOW);
    expect(values[1]).toBe('o-1');
  });

  it('re-checks the whole rule in the same statement', async () => {
    const { sql, values } = await runClaim(1, null);
    // Still a live draft, the count it was read with, below the cap.
    expect(sql).toContain(`o."status" = 'draft'`);
    expect(sql).toContain('o."deletedAt" IS NULL');
    expect(sql).toContain('o."draftRemindersSent" = ?');
    expect(values[2]).toBe(0);
    expect(sql).toContain('o."draftRemindersSent" < ?');
    expect(values[3]).toBe(MAX_DRAFT_REMINDERS);
    // Nothing changed since the cut-off: the row, the history, the request.
    expect(sql).toContain('o."updatedAt" <= ?');
    expect(sql).toContain(
      'SELECT 1 FROM "OrderAuditLog" l WHERE l."orderId" = o."id" AND l."createdAt" > ?',
    );
    expect(sql).toContain(
      'SELECT 1 FROM "SupplementalOrderRequest" r WHERE r."orderId" = o."id" AND r."updatedAt" > ?',
    );
    expect(values.slice(5)).toEqual([
      daysBefore(3),
      daysBefore(3),
      daysBefore(3),
    ]);
    // The doctor can still order: approved dentist, active, live, not dormant.
    expect(sql).toContain(`u."role" = 'dentist'`);
    expect(sql).toContain(`u."verificationStatus" = 'approved'`);
    expect(sql).toContain('u."isActive" = true');
    expect(sql).toContain('u."deletedAt" IS NULL');
    expect(sql).toContain('u."inactiveSince" IS NULL');
    // A child only while its case is live.
    expect(sql).toContain(`o."orderType" = 'initial' OR EXISTS`);
    expect(sql).toContain(
      'p."id" = o."parentOrderId" AND p."deletedAt" IS NULL',
    );
    // The switch, read under the same statement (no row = on).
    expect(sql).toContain('SELECT s."draftReminderEnabled"');
    expect(sql).toContain('), true)');
  });

  it('reminder 1 carries no gap check; reminder 2 needs the 1st to be old enough', async () => {
    const first = await runClaim(1, null);
    expect(first.values[4]).toBe(Prisma.empty);

    const second = await runClaim(1, daysBefore(4));
    const gap = second.values[4] as Prisma.Sql;
    expect(gap).not.toBe(Prisma.empty);
    expect(gap.sql.replace(/\s+/g, ' ')).toBe(
      'AND (o."lastDraftReminderAt" IS NULL OR o."lastDraftReminderAt" <= ?)',
    );
    expect(gap.values).toEqual([daysBefore(4)]);
    expect(second.values[2]).toBe(1);
    expect(second.values.slice(5)).toEqual([
      daysBefore(7),
      daysBefore(7),
      daysBefore(7),
    ]);
  });

  it('false when the UPDATE matched nothing (someone else claimed it, or it no longer qualifies)', async () => {
    await expect(runClaim(0, null)).resolves.toMatchObject({
      claimed: false,
    });
  });
});

describe('draft reminders repository: reads', () => {
  it('the switch defaults to on when no settings row exists', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    await expect(
      readDraftReminderSettings({
        companyBillingSettings: { findFirst },
      } as never),
    ).resolves.toEqual({ enabled: true });
    expect(findFirst).toHaveBeenCalledWith({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      select: { draftReminderEnabled: true },
    });
    findFirst.mockResolvedValue({ draftReminderEnabled: false });
    await expect(
      readDraftReminderSettings({
        companyBillingSettings: { findFirst },
      } as never),
    ).resolves.toEqual({ enabled: false });
  });

  it('the subject where mirrors the rules', () => {
    expect(DRAFT_REMINDER_SUBJECT_WHERE).toEqual({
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
        {
          parentOrderId: { not: null },
          parentOrder: { is: { deletedAt: null } },
        },
      ],
    });
  });

  it('the last history row per order, in one groupBy (none for no id)', async () => {
    const groupBy = jest.fn().mockResolvedValue([
      { orderId: 'o-1', _max: { createdAt: daysBefore(2) } },
      { orderId: 'o-2', _max: { createdAt: null } },
    ]);
    const db = { orderAuditLog: { groupBy } } as never;
    const result = await lastAuditByOrder(db, ['o-1', 'o-2', 'o-3']);
    expect(groupBy).toHaveBeenCalledWith({
      by: ['orderId'],
      where: { orderId: { in: ['o-1', 'o-2', 'o-3'] } },
      _max: { createdAt: true },
    });
    expect([...result.entries()]).toEqual([['o-1', daysBefore(2)]]);

    groupBy.mockClear();
    await expect(lastAuditByOrder(db, [])).resolves.toEqual(new Map());
    expect(groupBy).not.toHaveBeenCalled();
  });
});
