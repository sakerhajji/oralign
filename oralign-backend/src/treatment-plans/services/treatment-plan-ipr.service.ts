import { Injectable } from '@nestjs/common';
import { Prisma, TreatmentPlanIpr, UserRole } from '@prisma/client';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '../../common/exceptions/app.exception';
import { PrismaService } from '../../prisma/prisma.service';
import { OrderAccessPolicy } from '../../common/access/order-access.policy';
import {
  ReplaceTreatmentPlanIprContactDto,
  UpsertTreatmentPlanIprDto,
} from '../dto/treatment-plan-ipr.dto';
import {
  assertIprContact,
  IPR_ROW_ORDER,
  iprArchOf,
  iprStepLimit,
  validateIprEntries,
} from '../ipr/ipr-steps.rules';
import type { Caller } from '../../common/access/caller';

const PLANNER_ROLES: UserRole[] = [
  UserRole.admin,
  UserRole.super_admin,
  UserRole.designer,
];

/** Rows of one contact, whichever way round its teeth were stored. */
function contactWhere(
  treatmentPlanId: string,
  fromTooth: number,
  toTooth: number,
): Prisma.TreatmentPlanIprWhereInput {
  return {
    treatmentPlanId,
    OR: [
      { fromTooth, toTooth },
      { fromTooth: toTooth, toTooth: fromTooth },
    ],
  };
}

/**
 * Service for the `TreatmentPlanIpr` table — IPR entries lifted out of
 * OrderToothInstruction so the order odontogram and the treatment
 * odontogram own genuinely independent data.
 *
 * A contact (two adjacent teeth) holds one row per aligner step. The
 * planner editor writes a contact's whole entry list at once
 * (`replaceContact`, one transaction under a plan row lock, so two
 * planners saving the same contact never interleave); the legacy
 * single-entry route (`upsert`) only touches the contact's step-less row.
 */
@Injectable()
export class TreatmentPlanIprService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderAccess: OrderAccessPolicy,
  ) {}

  // ─── Auth helpers ────────────────────────────────────────────────────────

  private isPlanner(caller: Caller): boolean {
    return PLANNER_ROLES.includes(caller.role);
  }

  private assertPlannerRole(caller: Caller): void {
    if (!this.isPlanner(caller)) {
      throw new ForbiddenException(
        'Only planners can edit IPR / stripping entries.',
      );
    }
  }

  /**
   * Load a TreatmentPlan with the minimum order context needed for
   * authorization (plus the aligner counts that bound a step), throwing
   * the same error shape the rest of the domain uses.
   */
  private async loadPlanForAuth(treatmentPlanId: string) {
    const plan = await this.prisma.treatmentPlan.findUnique({
      where: { id: treatmentPlanId },
      select: {
        id: true,
        deletedAt: true,
        orderId: true,
        totalUpperAligners: true,
        totalLowerAligners: true,
        order: {
          select: {
            doctorId: true,
            assignedDesignerId: true,
            deletedAt: true,
          },
        },
      },
    });
    if (!plan || plan.deletedAt || plan.order.deletedAt) {
      throw new NotFoundException('Treatment plan not found.');
    }
    return plan;
  }

  /**
   * Read access — anyone who can read the parent order. Used by `list`.
   */
  private async assertReadable(
    treatmentPlanId: string,
    caller: Caller,
  ): Promise<{ id: string; orderId: string }> {
    const plan = await this.loadPlanForAuth(treatmentPlanId);
    this.orderAccess.assertCanRead(plan.order, caller);
    return plan;
  }

  /**
   * Write access — admin, super_admin, or the designer assigned to the
   * parent order. Doctors do NOT edit IPR — that's a planner job.
   */
  private async assertWritable(treatmentPlanId: string, caller: Caller) {
    const plan = await this.loadPlanForAuth(treatmentPlanId);
    this.orderAccess.assertCanPlan(
      plan.order,
      caller,
      'Only admins or the assigned designer can edit IPR / stripping on this plan.',
    );
    return plan;
  }

  /**
   * Serialises the IPR writes of one plan: a second save of the same
   * contact waits for the first to commit instead of interleaving its
   * delete / insert with it.
   */
  private async lockPlan(
    tx: Prisma.TransactionClient,
    treatmentPlanId: string,
  ): Promise<void> {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "TreatmentPlan"
      WHERE id = ${treatmentPlanId} AND "deletedAt" IS NULL
      FOR UPDATE`;
    if (rows.length === 0) {
      throw new NotFoundException('Treatment plan not found.');
    }
  }

  // ─── Public API ──────────────────────────────────────────────────────────

  /**
   * List every IPR entry on the plan in IPR_ROW_ORDER (contact by
   * contact, steps ascending) so the odontogram renders without churn.
   */
  async list(
    treatmentPlanId: string,
    caller: Caller,
  ): Promise<TreatmentPlanIpr[]> {
    await this.assertReadable(treatmentPlanId, caller);
    return this.prisma.treatmentPlanIpr.findMany({
      where: { treatmentPlanId },
      orderBy: IPR_ROW_ORDER,
    });
  }

  /**
   * Writes a contact's full entry list: its rows (either tooth order)
   * are replaced by `dto.entries` in one transaction, an empty list
   * clears the contact. Validation (amounts, steps bounded by the
   * plan's aligner count for the contact's arch, one entry per step):
   * ipr-steps.rules.ts. Answers the contact's rows as stored.
   */
  async replaceContact(
    treatmentPlanId: string,
    fromTooth: number,
    toTooth: number,
    dto: ReplaceTreatmentPlanIprContactDto,
    caller: Caller,
  ): Promise<TreatmentPlanIpr[]> {
    this.assertPlannerRole(caller);
    const plan = await this.assertWritable(treatmentPlanId, caller);
    assertIprContact(fromTooth, toTooth);
    const stepLimit = iprStepLimit(plan, iprArchOf(fromTooth));
    const where = contactWhere(treatmentPlanId, fromTooth, toTooth);

    return this.prisma.$transaction(async (tx) => {
      await this.lockPlan(tx, treatmentPlanId);
      const existing = await tx.treatmentPlanIpr.findMany({
        where,
        select: { step: true, value: true, note: true },
      });
      const rows = validateIprEntries(dto.entries, { stepLimit, existing });
      await tx.treatmentPlanIpr.deleteMany({ where });
      if (rows.length > 0) {
        await tx.treatmentPlanIpr.createMany({
          data: rows.map((row) => ({
            treatmentPlanId,
            fromTooth,
            toTooth,
            step: row.step,
            value: row.value,
            note: row.note,
            createdById: caller.userId,
          })),
        });
      }
      return tx.treatmentPlanIpr.findMany({ where, orderBy: IPR_ROW_ORDER });
    });
  }

  /**
   * LEGACY single-entry write (clients older than IPR steps): creates or
   * updates the contact's step-less row and leaves its step entries
   * alone. Same lenient amount check as before steps existed — an old
   * client cannot show the new rules.
   */
  async upsert(
    treatmentPlanId: string,
    dto: UpsertTreatmentPlanIprDto,
    caller: Caller,
  ): Promise<TreatmentPlanIpr> {
    this.assertPlannerRole(caller);
    await this.assertWritable(treatmentPlanId, caller);
    const { fromTooth, toTooth } = dto;
    assertIprContact(fromTooth, toTooth);

    const trimmedValue = dto.value?.trim() ?? '';
    if (!trimmedValue) {
      throw new BadRequestException(
        'IPR value (mm) is required. To clear a contact, use DELETE instead.',
      );
    }
    const note = dto.note?.trim();
    const data = {
      value: trimmedValue,
      note: note && note.length > 0 ? note : null,
    };

    return this.prisma.$transaction(async (tx) => {
      await this.lockPlan(tx, treatmentPlanId);
      const current = await tx.treatmentPlanIpr.findFirst({
        where: {
          ...contactWhere(treatmentPlanId, fromTooth, toTooth),
          step: null,
        },
        select: { id: true },
      });
      if (current) {
        return tx.treatmentPlanIpr.update({ where: { id: current.id }, data });
      }
      return tx.treatmentPlanIpr.create({
        data: {
          treatmentPlanId,
          fromTooth,
          toTooth,
          ...data,
          createdById: caller.userId,
        },
      });
    });
  }

  /**
   * Idempotent delete — removes every entry of one contact (all steps,
   * either tooth order). Missing rows are a soft success so the
   * front-end's "clear" button is safe under stale state.
   */
  async remove(
    treatmentPlanId: string,
    fromTooth: number,
    toTooth: number,
    caller: Caller,
  ): Promise<{ deleted: boolean }> {
    this.assertPlannerRole(caller);
    await this.assertWritable(treatmentPlanId, caller);
    assertIprContact(fromTooth, toTooth);

    const { count } = await this.prisma.treatmentPlanIpr.deleteMany({
      where: contactWhere(treatmentPlanId, fromTooth, toTooth),
    });
    return { deleted: count > 0 };
  }
}
