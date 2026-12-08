import { OrderStatus, SupplementalReviewStatus } from '@prisma/client';
import { reviewStatePatch } from './review-state';

const NOW = new Date('2026-11-12T09:30:00.000Z');
const FIRST_SUBMISSION = new Date('2026-11-02T08:00:00.000Z');

const neverSubmitted = { submittedAt: null };

// The price of a chargeable request goes with the review it came from.
const NO_CHARGE = {
  chargeHt: null,
  chargeNote: null,
  chargeSetAt: null,
  chargeSetById: null,
  chargeSetByName: null,
};
const submittedBefore = { submittedAt: FIRST_SUBMISSION };

describe('reviewStatePatch', () => {
  it('→ draft: back to an untouched draft, every review field cleared', () => {
    expect(reviewStatePatch(OrderStatus.draft, submittedBefore, NOW)).toEqual({
      reviewStatus: SupplementalReviewStatus.draft,
      submittedAt: null,
      reviewedAt: null,
      reviewedById: null,
      reviewedByName: null,
      reviewReason: null,
      correctionNumber: null,
      ...NO_CHARGE,
    });
  });

  it('→ submitted: pending again, the previous review and correction cleared', () => {
    expect(
      reviewStatePatch(OrderStatus.submitted, submittedBefore, NOW),
    ).toEqual({
      reviewStatus: SupplementalReviewStatus.pending,
      submittedAt: FIRST_SUBMISSION,
      reviewedAt: null,
      reviewedById: null,
      reviewedByName: null,
      reviewReason: null,
      correctionNumber: null,
      ...NO_CHARGE,
    });
  });

  it('→ submitted: stamps the submission when the request never had one', () => {
    expect(
      reviewStatePatch(OrderStatus.submitted, neverSubmitted, NOW),
    ).toMatchObject({ submittedAt: NOW });
  });

  it('→ rejected: the review status changes and the price is cleared, the review kept', () => {
    expect(
      reviewStatePatch(OrderStatus.rejected, submittedBefore, NOW),
    ).toEqual({
      reviewStatus: SupplementalReviewStatus.rejected,
      ...NO_CHARGE,
    });
  });

  it.each([OrderStatus.draft, OrderStatus.submitted, OrderStatus.rejected])(
    '→ %s: clears all five charge columns together (the CHECK holds)',
    (status) => {
      expect(reviewStatePatch(status, submittedBefore, NOW)).toMatchObject(
        NO_CHARGE,
      );
    },
  );

  const untouched = Object.values(OrderStatus).filter(
    (status) =>
      status !== OrderStatus.draft &&
      status !== OrderStatus.submitted &&
      status !== OrderStatus.rejected,
  );

  it.each(untouched)('→ %s: the review state is unchanged', (status) => {
    expect(reviewStatePatch(status, submittedBefore, NOW)).toBeNull();
  });
});
