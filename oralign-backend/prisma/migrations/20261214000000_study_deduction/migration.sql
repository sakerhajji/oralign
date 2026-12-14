-- ─────────────────────────────────────────────────────────────────
-- Study deduction: the study's value is taken off the pack price
-- ─────────────────────────────────────────────────────────────────
-- Owner decision 2026-12-14: a pack taken for a case is priced minus the
-- study's INITIAL value (treatment fee + CBCT supplement, HT), even when
-- the welcome gift waived the study. See quotations/study-deduction.rules.ts.
--
--   DentalOrder.studyFeeHt     the treatment fee (HT) frozen when the case
--                              left draft; with cbctFeeAmount, the study's
--                              initial value.
--   Quotation.studyDeductionHt what the pack quote took off (HT), frozen
--                              when the pack is attached.
--
-- Quotes are NOT re-priced here: a quote priced before this rule keeps its
-- figures (an admin may re-attach its pack while nothing is paid).
--
-- Idempotent (IF NOT EXISTS, IS NULL guards).

ALTER TABLE "DentalOrder" ADD COLUMN IF NOT EXISTS "studyFeeHt" DECIMAL(12,3);
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "studyDeductionHt" DECIMAL(12,3);

-- Cases submitted before the rule: the best known initial value. The HT
-- snapshot of the fee they paid or declared when there is one, else the
-- fee in the settings today (prices are HT since 2026-12-04).
UPDATE "DentalOrder" AS o
SET "studyFeeHt" = CASE
  WHEN o."treatmentFeeTvaRate" IS NOT NULL THEN o."treatmentFeeHt"
  ELSE COALESCE(
    (SELECT s."defaultTreatmentFee"
       FROM "CompanyBillingSettings" AS s
      WHERE s."isActive" = true
      ORDER BY s."updatedAt" DESC
      LIMIT 1),
    0)
END
WHERE o."studyFeeHt" IS NULL
  AND o."orderType" = 'initial'
  AND o."status" <> 'draft';
