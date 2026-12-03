import type { EventEmitter2 } from '@nestjs/event-emitter';
import {
  OrderStatus,
  OrderType,
  Prisma,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import { NotificationEvents } from '../../notifications/events/notification-events';
import type { PrismaService } from '../../prisma/prisma.service';
import { DraftReminderSweepService } from './draft-reminder-sweep.service';
import { DRAFT_REMINDER_SUBJECT_WHERE } from './draft-reminder.repository';
import { DAY_MS, MAX_DRAFT_REMINDERS } from './draft-reminder.rules';

const NOW = new Date('2026-12-02T09:00:00.000Z');
const daysBefore = (days: number) => new Date(NOW.getTime() - days * DAY_MS);

type Draft = {
  id: string;
  orderCode: string;
  orderType: OrderType;
  parentOrderId: string | null;
  status: OrderStatus;
  deletedAt: Date | null;
  updatedAt: Date;
  draftRemindersSent: number;
  lastDraftReminderAt: Date | null;
  doctor: {
    id: string;
    fullName: string;
    email: string;
    preferredLanguage: string;
    role: UserRole;
    verificationStatus: VerificationStatus;
    isActive: boolean;
    deletedAt: Date | null;
    inactiveSince: Date | null;
  };
  patient: { fullName: string };
  parentOrder: { deletedAt: Date | null } | null;
  supplementalRequest: { updatedAt: Date } | null;
};

function draft(over: Partial<Draft> = {}): Draft {
  return {
    id: 'o-1',
    orderCode: 'ORD-001',
    orderType: OrderType.initial,
    parentOrderId: null,
    status: OrderStatus.draft,
    deletedAt: null,
    updatedAt: daysBefore(4),
    draftRemindersSent: 0,
    lastDraftReminderAt: null,
    doctor: {
      id: 'u-doc',
      fullName: 'Dr Amel',
      email: 'amel@test.tn',
      preferredLanguage: 'fr',
      role: UserRole.dentist,
      verificationStatus: VerificationStatus.approved,
      isActive: true,
      deletedAt: null,
      inactiveSince: null,
    },
    patient: { fullName: 'Sami B' },
    parentOrder: null,
    supplementalRequest: null,
    ...over,
  };
}

type FindManyArgs = {
  where: {
    updatedAt: { lte: Date };
    id?: { gt: string };
    draftRemindersSent: { lt: number };
  };
  take: number;
};

/**
 * An in-memory stand-in for the delegates the sweep touches. The claim
 * ($executeRaw inside $transaction) behaves like the guarded UPDATE: it
 * matches only when draftRemindersSent still equals the value it was read
 * with, then bumps it (so a second pass sees the new state).
 */
function fakeDb(input: {
  enabled?: boolean | null;
  drafts?: Draft[];
  audits?: Record<string, Date>;
  /** orderId → what the claim does instead of matching. */
  claimOverride?: Record<string, 'refuse' | 'throw'>;
  /** The retirement UPDATE throws. */
  retireThrows?: boolean;
}) {
  const rows = (input.drafts ?? []).map((row) => ({ ...row }));
  const log: string[] = [];
  const findMany = jest.fn((args: FindManyArgs) => {
    const cursor = args.where.id?.gt;
    return Promise.resolve(
      rows
        .filter(
          (row) =>
            row.draftRemindersSent < args.where.draftRemindersSent.lt &&
            row.updatedAt.getTime() <= args.where.updatedAt.lte.getTime() &&
            (!cursor || row.id > cursor),
        )
        .sort((a, b) => (a.id < b.id ? -1 : 1))
        .slice(0, args.take)
        .map((row) => ({ ...row })),
    );
  });
  const groupBy = jest.fn((args: { where: { orderId: { in: string[] } } }) =>
    Promise.resolve(
      args.where.orderId.in
        .filter((id) => input.audits?.[id])
        .map((id) => ({
          orderId: id,
          _max: { createdAt: input.audits?.[id] ?? null },
        })),
    ),
  );
  const claims: Array<{ orderId: string; values: unknown[] }> = [];
  const retirements: Array<{ ids: string[]; values: unknown[] }> = [];
  const executeRaw = jest.fn(
    (strings: TemplateStringsArray, ...values: unknown[]) => {
      const sql = strings.join('?');
      if (!sql.includes('o."draftRemindersSent" + 1')) {
        // The retirement: SET count = cap WHERE id IN (…), guarded.
        const ids = (values[1] as Prisma.Sql).values as string[];
        log.push(`retire:${ids.join(',')}`);
        retirements.push({ ids, values });
        if (input.retireThrows) {
          return Promise.reject(new Error('lock timeout'));
        }
        const cutoff = values[3] as Date;
        let count = 0;
        for (const row of rows) {
          if (
            ids.includes(row.id) &&
            row.draftRemindersSent < (values[2] as number) &&
            row.updatedAt.getTime() < cutoff.getTime()
          ) {
            row.draftRemindersSent = values[0] as number;
            count += 1;
          }
        }
        return Promise.resolve(count);
      }
      const orderId = values.find(
        (value): value is string =>
          typeof value === 'string' && rows.some((row) => row.id === value),
      );
      log.push(`claim:${orderId}`);
      claims.push({ orderId: orderId ?? '', values });
      const override = orderId ? input.claimOverride?.[orderId] : undefined;
      if (override === 'throw') {
        return Promise.reject(new Error('deadlock detected'));
      }
      const row = rows.find((r) => r.id === orderId);
      // The compare-and-set value is the 3rd interpolation.
      if (
        !row ||
        override === 'refuse' ||
        row.draftRemindersSent !== values[2]
      ) {
        return Promise.resolve(0);
      }
      row.draftRemindersSent += 1;
      row.lastDraftReminderAt = values[0] as Date;
      return Promise.resolve(1);
    },
  );
  const prisma = {
    companyBillingSettings: {
      findFirst: jest.fn(() =>
        Promise.resolve(
          input.enabled === null
            ? null
            : { draftReminderEnabled: input.enabled ?? true },
        ),
      ),
    },
    dentalOrder: { findMany },
    orderAuditLog: { groupBy },
    $transaction: jest.fn(async (run: (tx: unknown) => Promise<unknown>) => {
      const result = await run({ $executeRaw: executeRaw });
      log.push('commit');
      return result;
    }),
  };
  return { prisma, rows, log, claims, retirements, findMany, executeRaw };
}

function makeSweep(db: ReturnType<typeof fakeDb>) {
  const emit = jest.fn((name: string, payload: { orderId: string }) => {
    db.log.push(`emit:${payload.orderId}`);
    return true;
  });
  const service = new DraftReminderSweepService(
    db.prisma as unknown as PrismaService,
    { emit } as unknown as EventEmitter2,
  );
  return { service, emit };
}

describe('DraftReminderSweepService', () => {
  it('does nothing while the switch is off', async () => {
    const db = fakeDb({ enabled: false, drafts: [draft()] });
    const { service, emit } = makeSweep(db);

    await expect(service.sweep(NOW)).resolves.toEqual({
      enabled: false,
      scanned: 0,
      due: 0,
      sent: 0,
      skipped: 0,
      failed: 0,
      retired: 0,
    });
    expect(db.findMany).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('runs when no settings row exists yet (the switch defaults to on)', async () => {
    const db = fakeDb({ enabled: null, drafts: [draft()] });
    const { service } = makeSweep(db);
    await expect(service.sweep(NOW)).resolves.toMatchObject({
      enabled: true,
      sent: 1,
    });
  });

  it('reads only subjects untouched for 3 days (the cheap pre-filter)', async () => {
    const db = fakeDb({ drafts: [] });
    const { service } = makeSweep(db);
    await service.sweep(NOW);
    const args = db.findMany.mock.calls[0][0] as unknown as {
      where: Record<string, unknown>;
      orderBy: unknown;
    };
    expect(args.where).toMatchObject({
      ...DRAFT_REMINDER_SUBJECT_WHERE,
      updatedAt: { lte: daysBefore(3) },
    });
    expect(args.where.draftRemindersSent).toEqual({ lt: MAX_DRAFT_REMINDERS });
    expect(args.orderBy).toEqual({ id: 'asc' });
  });

  it('a draft untouched for 3 days: reminder 1 claimed, then emitted AFTER the commit', async () => {
    const db = fakeDb({ drafts: [draft()] });
    const { service, emit } = makeSweep(db);

    const result = await service.sweep(NOW);

    expect(result).toMatchObject({ scanned: 1, due: 1, sent: 1, skipped: 0 });
    expect(db.log).toEqual(['claim:o-1', 'commit', 'emit:o-1']);
    const values = db.claims[0].values;
    expect(values[0]).toEqual(NOW); // lastDraftReminderAt
    expect(values[2]).toBe(0); // compare-and-set count
    expect(values[3]).toBe(MAX_DRAFT_REMINDERS);
    expect(values[4]).toBe(Prisma.empty); // no gap check on reminder 1
    expect(values.slice(5)).toEqual([
      daysBefore(3),
      daysBefore(3),
      daysBefore(3),
    ]);
    expect(emit).toHaveBeenCalledWith(NotificationEvents.OrderDraftReminder, {
      orderId: 'o-1',
      orderCode: 'ORD-001',
      orderType: OrderType.initial,
      reminderNumber: 1,
      isLast: false,
      doctorId: 'u-doc',
      fullName: 'Dr Amel',
      email: 'amel@test.tn',
      preferredLanguage: 'fr',
      patientName: 'Sami B',
      lastActivityAt: daysBefore(4).toISOString(),
      continuePath: '/dashboard/orders/o-1/edit',
      remindedAt: NOW.toISOString(),
    });
  });

  it('is idempotent: a second pass (or a second instance) sends nothing more', async () => {
    const db = fakeDb({ drafts: [draft()] });
    const { service, emit } = makeSweep(db);

    await service.sweep(NOW);
    const again = await service.sweep(new Date(NOW.getTime() + 60_000));

    expect(again).toMatchObject({ sent: 0 });
    expect(emit).toHaveBeenCalledTimes(1);
    expect(db.rows[0].draftRemindersSent).toBe(1);
  });

  it('two overlapping sweep() calls share one pass', async () => {
    const db = fakeDb({ drafts: [draft()] });
    const { service, emit } = makeSweep(db);

    const [a, b] = await Promise.all([service.sweep(NOW), service.sweep(NOW)]);

    expect(a).toBe(b);
    expect(db.executeRaw).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('a claim the guarded UPDATE refuses (edited, raced, switched off) emits nothing', async () => {
    const db = fakeDb({
      drafts: [draft()],
      claimOverride: { 'o-1': 'refuse' },
    });
    const { service, emit } = makeSweep(db);

    await expect(service.sweep(NOW)).resolves.toMatchObject({
      due: 1,
      sent: 0,
      skipped: 1,
    });
    expect(emit).not.toHaveBeenCalled();
  });

  it('one draft failing never stops the pass', async () => {
    const db = fakeDb({
      drafts: [
        draft({ id: 'o-1' }),
        draft({ id: 'o-2', orderCode: 'ORD-002' }),
      ],
      claimOverride: { 'o-1': 'throw' },
    });
    const { service, emit } = makeSweep(db);

    await expect(service.sweep(NOW)).resolves.toMatchObject({
      due: 2,
      sent: 1,
      failed: 1,
    });
    expect(emit).toHaveBeenCalledTimes(1);
    expect(emit.mock.calls[0][1]).toMatchObject({ orderId: 'o-2' });
  });

  it('a throwing bus never breaks the pass', async () => {
    const db = fakeDb({
      drafts: [draft({ id: 'o-1' }), draft({ id: 'o-2' })],
    });
    const emit = jest.fn(() => {
      throw new Error('listener exploded');
    });
    const service = new DraftReminderSweepService(
      db.prisma as unknown as PrismaService,
      { emit } as unknown as EventEmitter2,
    );

    await expect(service.sweep(NOW)).resolves.toMatchObject({ sent: 2 });
    expect(emit).toHaveBeenCalledTimes(2);
  });

  it('a recent history row (file upload, teeth) keeps the draft quiet', async () => {
    const db = fakeDb({
      drafts: [draft({ updatedAt: daysBefore(10) })],
      audits: { 'o-1': daysBefore(1) },
    });
    const { service, emit } = makeSweep(db);

    await expect(service.sweep(NOW)).resolves.toMatchObject({
      scanned: 1,
      due: 0,
    });
    expect(db.executeRaw).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });

  it('reminder 2 after 7 untouched days and 4 days after reminder 1, the last one', async () => {
    const db = fakeDb({
      drafts: [
        draft({
          updatedAt: daysBefore(8),
          draftRemindersSent: 1,
          lastDraftReminderAt: daysBefore(5),
        }),
      ],
    });
    const { service, emit } = makeSweep(db);

    await expect(service.sweep(NOW)).resolves.toMatchObject({ sent: 1 });
    const values = db.claims[0].values;
    expect(values[2]).toBe(1);
    // The gap check fragment (Prisma.sql), bound to now - 4 days.
    expect((values[4] as Prisma.Sql).values).toEqual([daysBefore(4)]);
    expect(values.slice(5)).toEqual([
      daysBefore(7),
      daysBefore(7),
      daysBefore(7),
    ]);
    expect(emit.mock.calls[0][1]).toMatchObject({
      reminderNumber: 2,
      isLast: true,
    });
    // Capped: a later pass never reads it again.
    await service.sweep(new Date(NOW.getTime() + 30 * DAY_MS));
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('a supplemental draft links to its case wizard and counts its answers as changes', async () => {
    const child = draft({
      id: 'child-1',
      orderCode: 'ORD-001-R01',
      orderType: OrderType.replacement,
      parentOrderId: 'case-1',
      parentOrder: { deletedAt: null },
      updatedAt: daysBefore(9),
      supplementalRequest: { updatedAt: daysBefore(4) },
    });
    const db = fakeDb({ drafts: [child] });
    const { service, emit } = makeSweep(db);

    await service.sweep(NOW);
    expect(emit.mock.calls[0][1]).toMatchObject({
      orderId: 'child-1',
      orderType: OrderType.replacement,
      lastActivityAt: daysBefore(4).toISOString(),
      continuePath:
        '/dashboard/orders/case-1/supplemental/new?type=replacement&requestId=child-1',
    });

    // Answers changed yesterday: not due.
    const fresh = fakeDb({
      drafts: [{ ...child, supplementalRequest: { updatedAt: daysBefore(1) } }],
    });
    const second = makeSweep(fresh);
    await expect(second.service.sweep(NOW)).resolves.toMatchObject({ due: 0 });
  });

  it('re-checks the subject rules on what it read (a dormant doctor is skipped)', async () => {
    const dormant = draft();
    dormant.doctor = { ...dormant.doctor, inactiveSince: daysBefore(1) };
    const db = fakeDb({ drafts: [dormant] });
    const { service, emit } = makeSweep(db);

    await expect(service.sweep(NOW)).resolves.toMatchObject({
      scanned: 1,
      due: 0,
    });
    expect(emit).not.toHaveBeenCalled();
  });

  describe('abandoned drafts (more than 30 days without a change)', () => {
    it('are retired in one guarded UPDATE: count set to the cap, no reminder, never read again', async () => {
      const db = fakeDb({
        drafts: [
          draft({ id: 'o-old', updatedAt: daysBefore(40) }),
          draft({
            id: 'o-once',
            updatedAt: daysBefore(45),
            draftRemindersSent: 1,
            lastDraftReminderAt: daysBefore(42),
          }),
          draft({ id: 'o-due', updatedAt: daysBefore(4) }),
        ],
      });
      const { service, emit } = makeSweep(db);

      await expect(service.sweep(NOW)).resolves.toMatchObject({
        scanned: 3,
        due: 1,
        sent: 1,
        retired: 2,
      });
      expect(db.retirements).toHaveLength(1);
      const { ids, values } = db.retirements[0];
      expect(ids).toEqual(['o-old', 'o-once']);
      // SET count = cap; guard: below the cap, nothing since now - 30 days.
      expect(values[0]).toBe(MAX_DRAFT_REMINDERS);
      expect(values[2]).toBe(MAX_DRAFT_REMINDERS);
      expect(values.slice(3)).toEqual([
        daysBefore(30),
        daysBefore(30),
        daysBefore(30),
      ]);
      expect(emit).toHaveBeenCalledTimes(1);
      expect(emit.mock.calls[0][1]).toMatchObject({ orderId: 'o-due' });
      // No reminder went out for them: lastDraftReminderAt untouched.
      const old = db.rows.find((row) => row.id === 'o-old');
      expect(old).toMatchObject({
        draftRemindersSent: MAX_DRAFT_REMINDERS,
        lastDraftReminderAt: null,
      });

      // The next pass never reads them (nor the one just reminded, too recent).
      const next = await service.sweep(new Date(NOW.getTime() + 60 * 60_000));
      expect(next).toMatchObject({ scanned: 1, retired: 0 });
      expect(db.retirements).toHaveLength(1);
    });

    it('the retirement SQL never touches updatedAt and re-checks the history and the request', async () => {
      const db = fakeDb({ drafts: [draft({ updatedAt: daysBefore(40) })] });
      const { service } = makeSweep(db);
      await service.sweep(NOW);
      const sql = (
        db.executeRaw.mock.calls[0][0] as unknown as TemplateStringsArray
      )
        .join('?')
        .replace(/\s+/g, ' ');
      const setClause = sql.slice(sql.indexOf(' SET '), sql.indexOf(' WHERE '));
      expect(setClause).toBe(' SET "draftRemindersSent" = ?');
      expect(sql).toContain('o."id" IN (?)');
      expect(sql).toContain(`o."status" = 'draft'`);
      expect(sql).toContain('o."draftRemindersSent" < ?');
      expect(sql).toContain('o."updatedAt" < ?');
      expect(sql).toContain(
        'SELECT 1 FROM "OrderAuditLog" l WHERE l."orderId" = o."id" AND l."createdAt" >= ?',
      );
      expect(sql).toContain(
        'SELECT 1 FROM "SupplementalOrderRequest" r WHERE r."orderId" = o."id" AND r."updatedAt" >= ?',
      );
    });

    it('an old row with a recent history row or request answer is alive: not retired', async () => {
      const child = draft({
        id: 'child-1',
        orderType: OrderType.replacement,
        parentOrderId: 'case-1',
        parentOrder: { deletedAt: null },
        updatedAt: daysBefore(60),
        supplementalRequest: { updatedAt: daysBefore(5) },
      });
      const db = fakeDb({
        drafts: [draft({ id: 'o-1', updatedAt: daysBefore(60) }), child],
        audits: { 'o-1': daysBefore(4) },
      });
      const { service, emit } = makeSweep(db);

      await expect(service.sweep(NOW)).resolves.toMatchObject({
        due: 2,
        sent: 2,
        retired: 0,
      });
      expect(db.retirements).toHaveLength(0);
      expect(emit).toHaveBeenCalledTimes(2);
    });

    it('a draft its doctor cannot finish is neither reminded nor retired', async () => {
      const dormant = draft({ updatedAt: daysBefore(40) });
      dormant.doctor = { ...dormant.doctor, inactiveSince: daysBefore(1) };
      const db = fakeDb({ drafts: [dormant] });
      const { service } = makeSweep(db);
      await expect(service.sweep(NOW)).resolves.toMatchObject({
        due: 0,
        retired: 0,
      });
      expect(db.executeRaw).not.toHaveBeenCalled();
    });

    it('a failing retirement is logged and never stops the pass', async () => {
      const db = fakeDb({
        drafts: [
          draft({ id: 'o-1', updatedAt: daysBefore(40) }),
          draft({ id: 'o-2', updatedAt: daysBefore(4) }),
        ],
        retireThrows: true,
      });
      const { service, emit } = makeSweep(db);
      await expect(service.sweep(NOW)).resolves.toMatchObject({
        sent: 1,
        retired: 0,
      });
      expect(emit).toHaveBeenCalledTimes(1);
      // Still below the cap: the next pass retries.
      expect(db.rows[0].draftRemindersSent).toBe(0);
    });
  });

  it('pages the drafts by id, whatever their number', async () => {
    const drafts = Array.from({ length: 201 }, (_, i) =>
      draft({ id: `o-${String(i).padStart(3, '0')}` }),
    );
    const db = fakeDb({ drafts });
    const { service, emit } = makeSweep(db);

    await expect(service.sweep(NOW)).resolves.toMatchObject({
      scanned: 201,
      sent: 201,
    });
    expect(db.findMany).toHaveBeenCalledTimes(2);
    expect(
      (db.findMany.mock.calls[1][0] as unknown as FindManyArgs).where.id,
    ).toEqual({ gt: 'o-199' });
    expect(emit).toHaveBeenCalledTimes(201);
  });
});
