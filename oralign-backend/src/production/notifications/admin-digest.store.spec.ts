import { ProductionNoticeStatus, UserRole } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  NOTICE_MAX_ATTEMPTS,
  NOTICE_SENDING_STALE_MS,
  NOTICE_SWEEP_BATCH,
} from '../production.constants';
import { ProductionAdminDigestStore } from './admin-digest.store';

const NOW = new Date('2026-11-28T12:00:00.000Z');

function makeStore() {
  const tx = {
    $queryRaw: jest.fn(),
    productionAdminDigest: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    productionEvent: { findMany: jest.fn().mockResolvedValue([]) },
    user: { findMany: jest.fn().mockResolvedValue([]) },
  };
  // The model getters and the transaction client share the mocks: a test
  // asserts the statements, and separately whether a transaction wraps them.
  const prisma = {
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    productionAdminDigest: tx.productionAdminDigest,
    productionEvent: tx.productionEvent,
    user: tx.user,
  };
  return {
    store: new ProductionAdminDigestStore(prisma as unknown as PrismaService),
    tx,
    prisma,
  };
}

/** The SQL text and the bound values of one tagged $queryRaw call. */
function rawCall(mock: jest.Mock, index: number) {
  const [strings, ...values] = mock.mock.calls[index] as [
    TemplateStringsArray,
    ...unknown[],
  ];
  return { sql: strings.join('?'), values };
}

describe('ProductionAdminDigestStore.claimDue', () => {
  it('recovers stale claims then claims due rows: one transaction, two statements, the APP clock bound', async () => {
    const { store, tx, prisma } = makeStore();
    tx.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'g-1' }, { id: 'g-2' }]);

    await expect(store.claimDue(NOW)).resolves.toEqual({
      claimedIds: ['g-1', 'g-2'],
      exhausted: [],
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);

    const stale = rawCall(tx.$queryRaw, 0);
    expect(stale.sql).toContain('UPDATE "ProductionAdminDigest"');
    expect(stale.sql).toContain(`WHERE status = 'sending'`);
    expect(stale.sql).toContain(`SET status = 'failed'`);
    expect(stale.sql).toContain(`"lastError" = 'interrupted'`);
    expect(stale.sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(stale.sql).toContain('RETURNING id, "orderId", attempts');
    expect(stale.values).toEqual([
      NOW,
      new Date(NOW.getTime() - NOTICE_SENDING_STALE_MS),
    ]);

    const claim = rawCall(tx.$queryRaw, 1);
    expect(claim.sql).toContain('UPDATE "ProductionAdminDigest"');
    expect(claim.sql).toContain(`status IN ('pending', 'failed')`);
    expect(claim.sql).toContain('"notBefore" <= ?');
    expect(claim.sql).toContain('attempts < ?');
    expect(claim.sql).toContain('FOR UPDATE SKIP LOCKED');
    expect(claim.sql).toContain(`SET status = 'sending'`);
    expect(claim.values).toEqual([
      NOW,
      NOW,
      NOTICE_MAX_ATTEMPTS,
      NOTICE_SWEEP_BATCH,
    ]);

    // Never the DB clock: timestamptz against timestamp(3) shifts by the
    // session TimeZone.
    for (const sql of [stale.sql, claim.sql]) {
      expect(sql.toLowerCase()).not.toMatch(/now\(\)|current_timestamp/);
    }
  });

  it('reports only the recovered rows that just ran out of attempts', async () => {
    const { store, tx } = makeStore();
    tx.$queryRaw
      .mockResolvedValueOnce([
        { id: 'g-1', orderId: 'o-1', attempts: NOTICE_MAX_ATTEMPTS },
        { id: 'g-2', orderId: 'o-2', attempts: 2 },
      ])
      .mockResolvedValueOnce([]);

    await expect(store.claimDue(NOW)).resolves.toEqual({
      claimedIds: [],
      exhausted: [{ id: 'g-1', orderId: 'o-1', attempts: NOTICE_MAX_ATTEMPTS }],
    });
  });
});

describe('ProductionAdminDigestStore.loadClaimed', () => {
  it('three calls: the digests (+ order, patient), their events once each, the active admins', async () => {
    const { store, tx, prisma } = makeStore();
    tx.productionAdminDigest.findMany.mockResolvedValue([
      { id: 'g-1', eventIds: ['e-1', 'e-2'] },
      { id: 'g-2', eventIds: ['e-2', 'e-3'] },
    ]);
    tx.productionEvent.findMany.mockResolvedValue([
      { id: 'e-1' },
      { id: 'e-2' },
      { id: 'e-3' },
    ]);
    const admins = [{ id: 'u-a', email: 'a@x.tn' }];
    tx.user.findMany.mockResolvedValue(admins);

    const batch = await store.loadClaimed(['g-1', 'g-2']);

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.productionAdminDigest.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['g-1', 'g-2'] } },
      select: expect.objectContaining({
        eventIds: true,
        sentToIds: true,
        attempts: true,
        order: {
          select: { orderCode: true, patient: { select: { fullName: true } } },
        },
      }) as unknown,
      orderBy: [{ notBefore: 'asc' }, { id: 'asc' }],
    });
    expect(tx.productionEvent.findMany).toHaveBeenCalledWith({
      where: { id: { in: ['e-1', 'e-2', 'e-3'] } },
      select: expect.objectContaining({
        declarationId: true,
        cancelledAt: true,
        createdByName: true,
      }) as unknown,
    });
    // Never a note nor a cancel reason in a digest.
    const eventSelect = (
      tx.productionEvent.findMany.mock.calls[0] as [
        { select: Record<string, unknown> },
      ]
    )[0].select;
    expect(eventSelect).not.toHaveProperty('note');
    expect(eventSelect).not.toHaveProperty('cancelReason');
    // Same audience as broadcastToAdmins: active admins and super admins.
    expect(tx.user.findMany).toHaveBeenCalledWith({
      where: {
        deletedAt: null,
        isActive: true,
        role: { in: [UserRole.admin, UserRole.super_admin] },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        preferredLanguage: true,
      },
      orderBy: { id: 'asc' },
    });
    expect([...batch.events.keys()]).toEqual(['e-1', 'e-2', 'e-3']);
    expect(batch.admins).toBe(admins);
    expect(batch.digests).toHaveLength(2);
  });

  it('no event to read: no event query', async () => {
    const { store, tx } = makeStore();
    await store.loadClaimed(['g-404']);
    expect(tx.productionEvent.findMany).not.toHaveBeenCalled();
    expect(tx.user.findMany).toHaveBeenCalledTimes(1);
  });
});

describe('ProductionAdminDigestStore writes', () => {
  it('markRecipientSent pushes the admin id, unguarded (the mail went out)', async () => {
    const { store, tx } = makeStore();
    await store.markRecipientSent('g-1', 'u-a');
    expect(tx.productionAdminDigest.updateMany).toHaveBeenCalledWith({
      where: { id: 'g-1' },
      data: { sentToIds: { push: 'u-a' } },
    });
  });

  it('markSent: by id only', async () => {
    const { store, tx } = makeStore();
    await store.markSent('g-1', NOW);
    expect(tx.productionAdminDigest.updateMany).toHaveBeenCalledWith({
      where: { id: 'g-1' },
      data: {
        status: ProductionNoticeStatus.sent,
        sentAt: NOW,
        skipReason: null,
      },
    });
  });

  it('markSkipped and markFailed: guarded on our claim (`sending`)', async () => {
    const { store, tx } = makeStore();
    await expect(
      store.markSkipped('g-1', 'cancelled_before_send'),
    ).resolves.toBe(true);
    expect(tx.productionAdminDigest.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'g-1', status: ProductionNoticeStatus.sending },
      data: {
        status: ProductionNoticeStatus.skipped,
        skipReason: 'cancelled_before_send',
      },
    });

    const failure = {
      attempts: 2,
      lastError: 'smtp down',
      notBefore: new Date(NOW.getTime() + 300_000),
    };
    tx.productionAdminDigest.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(store.markFailed('g-1', failure)).resolves.toBe(false);
    expect(tx.productionAdminDigest.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'g-1', status: ProductionNoticeStatus.sending },
      data: { status: ProductionNoticeStatus.failed, ...failure },
    });
  });
});
