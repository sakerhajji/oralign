import { UserRole } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderAccessPolicy } from '../../common/access/order-access.policy';
import type { Caller } from '../../common/access/caller';
import {
  AppException,
  ForbiddenException,
} from '../../common/exceptions/app.exception';
import { IPR_ERROR } from '../ipr/ipr-steps.rules';
import { TreatmentPlanIprService } from './treatment-plan-ipr.service';

const admin: Caller = { userId: 'u-admin', role: UserRole.admin };
const designer: Caller = { userId: 'u-designer', role: UserRole.designer };
const dentist: Caller = { userId: 'u-doctor', role: UserRole.dentist };

const CONTACT_12_11 = {
  treatmentPlanId: 'plan-1',
  OR: [
    { fromTooth: 12, toTooth: 11 },
    { fromTooth: 11, toTooth: 12 },
  ],
};

function setup(
  options: {
    plan?: Record<string, unknown> | null;
    existing?: Array<{
      step: number | null;
      value: string;
      note: string | null;
    }>;
    stored?: unknown[];
    stepless?: { id: string } | null;
    canPlan?: boolean;
    lockedRows?: Array<{ id: string }>;
  } = {},
) {
  const tx = {
    $queryRaw: jest
      .fn()
      .mockResolvedValue(options.lockedRows ?? [{ id: 'plan-1' }]),
    treatmentPlanIpr: {
      findMany: jest
        .fn()
        // 1st call: the contact's current rows; 2nd: the rows as stored.
        .mockResolvedValueOnce(options.existing ?? [])
        .mockResolvedValueOnce(options.stored ?? [{ id: 'r1' }]),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      createMany: jest.fn().mockResolvedValue({ count: 2 }),
      findFirst: jest.fn().mockResolvedValue(options.stepless ?? null),
      update: jest.fn().mockResolvedValue({ id: 'updated' }),
      create: jest.fn().mockResolvedValue({ id: 'created' }),
    },
  };
  const plan =
    options.plan === undefined
      ? {
          id: 'plan-1',
          orderId: 'o-1',
          deletedAt: null,
          totalUpperAligners: 20,
          totalLowerAligners: 14,
          order: {
            doctorId: 'u-doctor',
            assignedDesignerId: 'u-designer',
            deletedAt: null,
          },
        }
      : options.plan;
  const prisma = {
    treatmentPlan: { findUnique: jest.fn().mockResolvedValue(plan) },
    treatmentPlanIpr: {
      findMany: jest.fn().mockResolvedValue([]),
      deleteMany: jest.fn().mockResolvedValue({ count: 3 }),
    },
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  const orderAccess = {
    assertCanPlan: jest.fn(() => {
      if (options.canPlan === false) throw new ForbiddenException('no');
    }),
    assertCanRead: jest.fn(),
  };
  const service = new TreatmentPlanIprService(
    prisma as unknown as PrismaService,
    orderAccess as unknown as OrderAccessPolicy,
  );
  return { service, prisma, tx, orderAccess };
}

async function rejection(promise: Promise<unknown>): Promise<AppException> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AppException) return error;
    throw error;
  }
  throw new Error('expected a rejection');
}

describe('TreatmentPlanIprService.replaceContact', () => {
  it("replaces the contact's rows (both storage orders) under the plan lock", async () => {
    const { service, tx } = setup({ stored: [{ id: 'a' }, { id: 'b' }] });
    await expect(
      service.replaceContact(
        'plan-1',
        12,
        11,
        {
          entries: [
            { step: 19, value: '0.1' },
            { step: 12, value: '0,3' },
          ],
        },
        designer,
      ),
    ).resolves.toEqual([{ id: 'a' }, { id: 'b' }]);

    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.treatmentPlanIpr.deleteMany).toHaveBeenCalledWith({
      where: CONTACT_12_11,
    });
    expect(tx.treatmentPlanIpr.createMany).toHaveBeenCalledWith({
      data: [
        {
          treatmentPlanId: 'plan-1',
          fromTooth: 12,
          toTooth: 11,
          step: 19,
          value: '0.1',
          note: null,
          createdById: 'u-designer',
        },
        {
          treatmentPlanId: 'plan-1',
          fromTooth: 12,
          toTooth: 11,
          step: 12,
          value: '0.3',
          note: null,
          createdById: 'u-designer',
        },
      ],
    });
    // The lock comes first; the answer is read after the write.
    const lockOrder = tx.$queryRaw.mock.invocationCallOrder[0];
    expect(lockOrder).toBeLessThan(
      tx.treatmentPlanIpr.deleteMany.mock.invocationCallOrder[0],
    );
    expect(tx.treatmentPlanIpr.findMany).toHaveBeenLastCalledWith({
      where: CONTACT_12_11,
      orderBy: expect.any(Array) as unknown,
    });
  });

  it('clears the contact on an empty list (no insert)', async () => {
    const { service, tx } = setup({ stored: [] });
    await expect(
      service.replaceContact('plan-1', 12, 11, { entries: [] }, admin),
    ).resolves.toEqual([]);
    expect(tx.treatmentPlanIpr.deleteMany).toHaveBeenCalled();
    expect(tx.treatmentPlanIpr.createMany).not.toHaveBeenCalled();
  });

  it("bounds the step by the aligner count of the contact's arch", async () => {
    // Lower contact: 14 lower aligners, so step 15 is refused…
    const lower = setup();
    const error = await rejection(
      lower.service.replaceContact(
        'plan-1',
        32,
        33,
        { entries: [{ step: 15, value: '0.5' }] },
        admin,
      ),
    );
    expect(error.errorCode).toBe(IPR_ERROR.STEP_OUT_OF_RANGE);
    expect(error.details).toEqual({ max: 14, step: 15 });
    expect(lower.tx.treatmentPlanIpr.deleteMany).not.toHaveBeenCalled();

    // …while an upper contact takes it (20 upper aligners).
    const upper = setup();
    await upper.service.replaceContact(
      'plan-1',
      12,
      11,
      { entries: [{ step: 15, value: '0.5' }] },
      admin,
    );
    expect(upper.tx.treatmentPlanIpr.createMany).toHaveBeenCalled();
  });

  it('allows steps up to 99 while the plan has no aligner count', async () => {
    const { service, tx } = setup({
      plan: {
        id: 'plan-1',
        orderId: 'o-1',
        deletedAt: null,
        totalUpperAligners: null,
        totalLowerAligners: null,
        order: {
          doctorId: 'u-doctor',
          assignedDesignerId: null,
          deletedAt: null,
        },
      },
    });
    await service.replaceContact(
      'plan-1',
      12,
      11,
      { entries: [{ step: 99, value: '0.2' }] },
      admin,
    );
    expect(tx.treatmentPlanIpr.createMany).toHaveBeenCalled();
    const error = await rejection(
      setup({
        plan: {
          id: 'plan-1',
          orderId: 'o-1',
          deletedAt: null,
          totalUpperAligners: null,
          totalLowerAligners: null,
          order: {
            doctorId: 'u-doctor',
            assignedDesignerId: null,
            deletedAt: null,
          },
        },
      }).service.replaceContact(
        'plan-1',
        12,
        11,
        { entries: [{ step: 100, value: '0.2' }] },
        admin,
      ),
    );
    expect(error.errorCode).toBe(IPR_ERROR.STEP_OUT_OF_RANGE);
  });

  it('keeps an unchanged legacy row next to the new steps', async () => {
    const { service, tx } = setup({
      existing: [{ step: null, value: '0', note: 'S5' }],
    });
    await service.replaceContact(
      'plan-1',
      12,
      11,
      {
        entries: [
          { step: null, value: '0', note: 'S5' },
          { step: 5, value: '0.2' },
        ],
      },
      admin,
    );
    const [[{ data }]] = tx.treatmentPlanIpr.createMany.mock.calls as Array<
      [{ data: Array<Record<string, unknown>> }]
    >;
    expect(data.map((r) => [r.step, r.value, r.note])).toEqual([
      [null, '0', 'S5'],
      [5, '0.2', null],
    ]);
  });

  it('refuses a doctor before touching the database', async () => {
    const { service, prisma } = setup();
    const error = await rejection(
      service.replaceContact('plan-1', 12, 11, { entries: [] }, dentist),
    );
    expect(error.statusCode).toBe(403);
    expect(prisma.treatmentPlan.findUnique).not.toHaveBeenCalled();
  });

  it('refuses a designer who is not assigned to the order', async () => {
    const { service, prisma } = setup({ canPlan: false });
    const error = await rejection(
      service.replaceContact('plan-1', 12, 11, { entries: [] }, designer),
    );
    expect(error.statusCode).toBe(403);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses teeth that are not in contact', async () => {
    const { service, prisma } = setup();
    const error = await rejection(
      service.replaceContact('plan-1', 11, 13, { entries: [] }, admin),
    );
    expect(error.errorCode).toBe(IPR_ERROR.CONTACT_INVALID);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('answers 404 for a plan deleted between the check and the lock', async () => {
    const { service, tx } = setup({ lockedRows: [] });
    const error = await rejection(
      service.replaceContact('plan-1', 12, 11, { entries: [] }, admin),
    );
    expect(error.statusCode).toBe(404);
    expect(tx.treatmentPlanIpr.deleteMany).not.toHaveBeenCalled();
  });
});

describe('TreatmentPlanIprService.upsert (legacy single-entry route)', () => {
  it("updates the contact's step-less row when it exists", async () => {
    const { service, tx } = setup({ stepless: { id: 'legacy-1' } });
    await expect(
      service.upsert(
        'plan-1',
        { fromTooth: 12, toTooth: 11, value: ' 0.2 ', note: ' 5 ' },
        admin,
      ),
    ).resolves.toEqual({ id: 'updated' });
    expect(tx.treatmentPlanIpr.findFirst).toHaveBeenCalledWith({
      where: { ...CONTACT_12_11, step: null },
      select: { id: true },
    });
    expect(tx.treatmentPlanIpr.update).toHaveBeenCalledWith({
      where: { id: 'legacy-1' },
      data: { value: '0.2', note: '5' },
    });
    expect(tx.treatmentPlanIpr.create).not.toHaveBeenCalled();
  });

  it('creates a step-less row otherwise, leaving the step rows alone', async () => {
    const { service, tx } = setup();
    await service.upsert(
      'plan-1',
      { fromTooth: 12, toTooth: 11, value: '0.2' },
      designer,
    );
    expect(tx.treatmentPlanIpr.create).toHaveBeenCalledWith({
      data: {
        treatmentPlanId: 'plan-1',
        fromTooth: 12,
        toTooth: 11,
        value: '0.2',
        note: null,
        createdById: 'u-designer',
      },
    });
    expect(tx.treatmentPlanIpr.deleteMany).not.toHaveBeenCalled();
  });

  it('still requires an amount', async () => {
    const { service } = setup();
    const error = await rejection(
      service.upsert(
        'plan-1',
        { fromTooth: 12, toTooth: 11, value: '  ' },
        admin,
      ),
    );
    expect(error.statusCode).toBe(400);
  });
});

describe('TreatmentPlanIprService.remove / list', () => {
  it('removes every step of the contact, whichever way it was stored', async () => {
    const { service, prisma } = setup();
    await expect(service.remove('plan-1', 11, 12, admin)).resolves.toEqual({
      deleted: true,
    });
    expect(prisma.treatmentPlanIpr.deleteMany).toHaveBeenCalledWith({
      where: {
        treatmentPlanId: 'plan-1',
        OR: [
          { fromTooth: 11, toTooth: 12 },
          { fromTooth: 12, toTooth: 11 },
        ],
      },
    });
  });

  it('reports a no-op on an empty contact', async () => {
    const { service, prisma } = setup();
    prisma.treatmentPlanIpr.deleteMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.remove('plan-1', 11, 12, admin)).resolves.toEqual({
      deleted: false,
    });
  });

  it('lets the doctor read, steps ascending within each contact', async () => {
    const { service, prisma, orderAccess } = setup();
    await service.list('plan-1', dentist);
    expect(orderAccess.assertCanRead).toHaveBeenCalled();
    expect(prisma.treatmentPlanIpr.findMany).toHaveBeenCalledWith({
      where: { treatmentPlanId: 'plan-1' },
      orderBy: [
        { fromTooth: 'asc' },
        { toTooth: 'asc' },
        { step: { sort: 'asc', nulls: 'first' } },
      ],
    });
  });
});
