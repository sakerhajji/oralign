-- ─────────────────────────────────────────────────────────────────
-- IPR steps: several IPR entries per contact, each at an aligner step
-- ─────────────────────────────────────────────────────────────────
-- A contact (two adjacent teeth) used to hold ONE amount in mm plus a
-- free "note". The planner now records each reduction with the aligner
-- step it is done at (0.3 mm at step 12, then 0.1 mm at step 19), so a
-- contact holds one row per step and its total is the sum of its rows.
--
-- Existing rows are kept exactly as they are: step stays NULL ("step
-- not specified") and their note is NOT turned into a step — a note can
-- be "5", "S5", "mid"… and guessing would put wrong steps on clinical
-- plans. The planner can give such a row a step in the editor.
--
-- Idempotent (IF [NOT] EXISTS) like the migration that created the table.

ALTER TABLE "TreatmentPlanIpr" ADD COLUMN IF NOT EXISTS "step" INTEGER;

-- A step is 1-based; the upper bound (the plan's aligner count) is a
-- service rule, as it changes with the plan.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'TreatmentPlanIpr_step_check'
  ) THEN
    ALTER TABLE "TreatmentPlanIpr"
      ADD CONSTRAINT "TreatmentPlanIpr_step_check" CHECK ("step" IS NULL OR "step" >= 1);
  END IF;
END $$;

-- One row per contact AND step (was: one row per contact).
DROP INDEX IF EXISTS "TreatmentPlanIpr_treatmentPlanId_fromTooth_toTooth_key";

CREATE UNIQUE INDEX IF NOT EXISTS "TreatmentPlanIpr_treatmentPlanId_fromTooth_toTooth_step_key"
  ON "TreatmentPlanIpr"("treatmentPlanId", "fromTooth", "toTooth", "step");

-- NULLs are distinct in the index above, so this partial index keeps at
-- most one step-less (legacy) row per contact. Every existing row is
-- step-less and was unique per contact, so it builds on any data.
CREATE UNIQUE INDEX IF NOT EXISTS "TreatmentPlanIpr_contact_unstaged_key"
  ON "TreatmentPlanIpr"("treatmentPlanId", "fromTooth", "toTooth")
  WHERE "step" IS NULL;
