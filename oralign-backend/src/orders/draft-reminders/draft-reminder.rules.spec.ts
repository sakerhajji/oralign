import {
  OrderStatus,
  OrderType,
  UserRole,
  VerificationStatus,
} from '@prisma/client';
import {
  abandonedCutoff,
  DAY_MS,
  DRAFT_REMINDER_IDLE_DAYS,
  DRAFT_REMINDER_MAX_IDLE_DAYS,
  MAX_DRAFT_REMINDERS,
  draftContinuePath,
  isAbandonedDraft,
  isDraftReminderSubject,
  lastDraftActivity,
  nextDraftReminder,
  type DraftReminderSubject,
} from './draft-reminder.rules';

const NOW = new Date('2026-12-02T09:00:00.000Z');
const daysBefore = (days: number) => new Date(NOW.getTime() - days * DAY_MS);
const HOUR_MS = 60 * 60 * 1000;

const due = (
  remindersSent: number,
  lastActivityAt: Date,
  lastReminderAt: Date | null = null,
) =>
  nextDraftReminder({
    remindersSent,
    lastReminderAt,
    lastActivityAt,
    now: NOW,
  });

function subject(
  over: Partial<DraftReminderSubject> = {},
  doctor: Partial<DraftReminderSubject['doctor']> = {},
): DraftReminderSubject {
  return {
    status: OrderStatus.draft,
    deletedAt: null,
    orderType: OrderType.initial,
    parentOrderId: null,
    parentOrder: null,
    ...over,
    doctor: {
      role: UserRole.dentist,
      verificationStatus: VerificationStatus.approved,
      isActive: true,
      deletedAt: null,
      inactiveSince: null,
      ...doctor,
    },
  };
}

describe('draft reminders: the schedule', () => {
  it('is 3 days then 7 days, 2 reminders at most', () => {
    expect(DRAFT_REMINDER_IDLE_DAYS).toEqual([3, 7]);
    expect(MAX_DRAFT_REMINDERS).toBe(2);
  });

  it('reminder 1 once the draft has not changed for 3 days, not a minute before', () => {
    expect(due(0, new Date(NOW.getTime() - 3 * DAY_MS + 60_000))).toBeNull();
    const first = due(0, daysBefore(3));
    expect(first).toEqual({
      number: 1,
      isLast: false,
      lastActivityAt: daysBefore(3),
      idleSince: daysBefore(3),
      gapSince: null,
    });
  });

  it('reminder 2 once the draft has not changed for 7 days (and it is the last)', () => {
    // Reminded at day 3, untouched since: day 6 is too early, day 7 is due.
    expect(due(1, daysBefore(6), daysBefore(3))).toBeNull();
    expect(due(1, daysBefore(7), daysBefore(4))).toEqual({
      number: 2,
      isLast: true,
      lastActivityAt: daysBefore(7),
      idleSince: daysBefore(7),
      gapSince: daysBefore(4),
    });
  });

  it('never a 3rd reminder, however long the draft stays untouched', () => {
    expect(due(2, daysBefore(8), daysBefore(4))).toBeNull();
    expect(due(2, daysBefore(29), daysBefore(20))).toBeNull();
    // A corrupt count above the cap is still capped.
    expect(due(5, daysBefore(10))).toBeNull();
  });

  it('an edit after reminder 1 restarts the clock, not the count', () => {
    // Reminder 1 at day -10, edited at day -5: 5 idle days < 7, nothing yet.
    expect(due(1, daysBefore(5), daysBefore(10))).toBeNull();
    // 7 days after that edit: reminder 2, the last one.
    const second = due(1, daysBefore(7), daysBefore(10));
    expect(second).toMatchObject({ number: 2, isLast: true });
  });

  it('an edit after the 2nd reminder never re-opens the series', () => {
    expect(due(2, daysBefore(7), daysBefore(12))).toBeNull();
  });

  it('two reminders of one draft are at least 4 days apart', () => {
    // Found 20 days idle (first run): reminder 1 now...
    expect(due(0, daysBefore(20))).toMatchObject({ number: 1 });
    // ...and the next pass, an hour later, does NOT send reminder 2.
    expect(
      due(1, daysBefore(20), new Date(NOW.getTime() - HOUR_MS)),
    ).toBeNull();
    // 4 days later it does.
    expect(due(1, daysBefore(20), daysBefore(4))).toMatchObject({
      number: 2,
    });
  });

  it('a draft untouched for more than 30 days is abandoned: no reminder', () => {
    expect(DRAFT_REMINDER_MAX_IDLE_DAYS).toBe(30);
    expect(due(0, daysBefore(30))).toMatchObject({ number: 1 });
    expect(due(0, new Date(daysBefore(30).getTime() - 60_000))).toBeNull();
    expect(due(1, daysBefore(31), daysBefore(10))).toBeNull();
  });

  it('abandoned is exactly "more than 30 days without a change", the retirement cut-off its mirror', () => {
    expect(isAbandonedDraft(daysBefore(30), NOW)).toBe(false);
    expect(isAbandonedDraft(new Date(daysBefore(30).getTime() - 1), NOW)).toBe(
      true,
    );
    // A change at or after the cut-off keeps the draft alive (the SQL
    // guard: updatedAt < cut-off, no history / request row >= cut-off).
    expect(abandonedCutoff(NOW)).toEqual(daysBefore(30));
  });
});

describe('draft reminders: the last change of a draft', () => {
  it('is the latest of the order row, the request answers and the history', () => {
    expect(
      lastDraftActivity({
        updatedAt: daysBefore(9),
        requestUpdatedAt: null,
        lastAuditAt: null,
      }),
    ).toEqual(daysBefore(9));
    // A file uploaded yesterday (history row only) counts as a change.
    expect(
      lastDraftActivity({
        updatedAt: daysBefore(9),
        requestUpdatedAt: null,
        lastAuditAt: daysBefore(1),
      }),
    ).toEqual(daysBefore(1));
    // A supplemental draft's answers live on the request row.
    expect(
      lastDraftActivity({
        updatedAt: daysBefore(9),
        requestUpdatedAt: daysBefore(2),
        lastAuditAt: daysBefore(4),
      }),
    ).toEqual(daysBefore(2));
    // Never before the order row's own updatedAt.
    expect(
      lastDraftActivity({
        updatedAt: daysBefore(3),
        requestUpdatedAt: daysBefore(8),
        lastAuditAt: daysBefore(9),
      }),
    ).toEqual(daysBefore(3));
  });
});

describe('draft reminders: who is reminded', () => {
  it('a live initial draft of an approved, active dentist', () => {
    expect(isDraftReminderSubject(subject())).toBe(true);
  });

  it('never a submitted (or later) order', () => {
    for (const status of [
      OrderStatus.submitted,
      OrderStatus.under_review,
      OrderStatus.canceled,
    ]) {
      expect(isDraftReminderSubject(subject({ status }))).toBe(false);
    }
  });

  it('never a draft in the trash', () => {
    expect(isDraftReminderSubject(subject({ deletedAt: daysBefore(1) }))).toBe(
      false,
    );
  });

  it('never a dormant, blocked, archived or unapproved doctor, nor a non-dentist', () => {
    expect(
      isDraftReminderSubject(subject({}, { inactiveSince: daysBefore(2) })),
    ).toBe(false);
    expect(isDraftReminderSubject(subject({}, { isActive: false }))).toBe(
      false,
    );
    expect(
      isDraftReminderSubject(subject({}, { deletedAt: daysBefore(2) })),
    ).toBe(false);
    expect(
      isDraftReminderSubject(
        subject({}, { verificationStatus: VerificationStatus.pending }),
      ),
    ).toBe(false);
    expect(
      isDraftReminderSubject(
        subject({}, { verificationStatus: VerificationStatus.rejected }),
      ),
    ).toBe(false);
    expect(isDraftReminderSubject(subject({}, { role: UserRole.admin }))).toBe(
      false,
    );
  });

  it('a supplemental draft only while its case is live', () => {
    const child = {
      orderType: OrderType.replacement,
      parentOrderId: 'case-1',
    };
    expect(
      isDraftReminderSubject(
        subject({ ...child, parentOrder: { deletedAt: null } }),
      ),
    ).toBe(true);
    expect(
      isDraftReminderSubject(
        subject({ ...child, parentOrder: { deletedAt: daysBefore(1) } }),
      ),
    ).toBe(false);
    expect(
      isDraftReminderSubject(
        subject({ ...child, parentOrderId: null, parentOrder: null }),
      ),
    ).toBe(false);
  });
});

describe('draft reminders: the link that reopens the draft', () => {
  it('the initial wizard for a case', () => {
    expect(
      draftContinuePath({
        id: 'o-1',
        orderType: OrderType.initial,
        parentOrderId: null,
      }),
    ).toBe('/dashboard/orders/o-1/edit');
  });

  it("the case's supplemental wizard with the request preselected for a child", () => {
    expect(
      draftContinuePath({
        id: 'child-1',
        orderType: OrderType.additional_aligners,
        parentOrderId: 'case-1',
      }),
    ).toBe(
      '/dashboard/orders/case-1/supplemental/new?type=additional_aligners&requestId=child-1',
    );
  });

  it('none for a child that lost its case', () => {
    expect(
      draftContinuePath({
        id: 'child-1',
        orderType: OrderType.warranty,
        parentOrderId: null,
      }),
    ).toBeNull();
  });
});
