-- ─────────────────────────────────────────────────────────────────
-- IPR: legacy notes that hold the aligner step become real steps
-- ─────────────────────────────────────────────────────────────────
-- Before IPR steps existed (20261211000000_ipr_steps), the planner typed
-- the aligner step in the free « note » beside the amount: "4", "12",
-- "S5", "étape 5". Those rows were kept step-less and the app lists them
-- under « Étape non précisée », although the team did write the step.
-- The owner confirmed (2026-12-18) that such a note IS the step.
--
-- A row is converted only when everything is unambiguous:
--   • the note is a step number, alone or after "étape", "etape",
--     "step", "stage", "S", "E", "#" or "n°" (case ignored);
--   • the step is at least 1 and at most the plan's aligner count for
--     the contact's arch (99 when the plan has no count yet);
--   • the amount is a valid reduction (more than 0, at most 1 mm, two
--     decimals at most; "0,3" is stored as "0.3");
--   • the contact has no row at that step already.
-- The note is cleared (it was the step). Anything else ("mid", "5-6",
-- "0" amounts, conflicts) stays a step-less row, as before.
--
-- An early client stored some rows the other way round (the step in
-- « value », the amount in « note »: "12" / "0.3"; the app already reads
-- them that way, readIprRow): a whole number of 2 or more in « value »
-- with a valid amount in « note » is converted the same way.
--
-- Idempotent: converted rows have a step and are not selected again.

-- MATERIALIZED + CASE: the casts only ever see text the regexes accepted.
WITH legacy AS MATERIALIZED (
  -- The step in the note, the amount in the value.
  SELECT
    i."id",
    i."treatmentPlanId",
    i."fromTooth",
    i."toTooth",
    CAST(substring(btrim(i."note") FROM '([0-9]{1,3})$') AS INTEGER) AS "noteStep",
    CASE
      WHEN replace(btrim(i."value"), ',', '.') ~ '^\.' THEN '0' || replace(btrim(i."value"), ',', '.')
      ELSE replace(btrim(i."value"), ',', '.')
    END AS "mm",
    CASE
      WHEN i."fromTooth" / 10 <= 2 THEN p."totalUpperAligners"
      ELSE p."totalLowerAligners"
    END AS "alignerCount"
  FROM "TreatmentPlanIpr" i
  JOIN "TreatmentPlan" p ON p."id" = i."treatmentPlanId"
  WHERE i."step" IS NULL
    AND i."note" ~* '^\s*((é|É|e)tape|step|stage|s|e|#|n°)?\s*[:.]?\s*[0-9]{1,3}\s*$'
    AND replace(btrim(i."value"), ',', '.') ~ '^([0-9]{1,2}(\.[0-9]{1,2})?|\.[0-9]{1,2})$'
  UNION ALL
  -- Swapped: the step in the value, the amount in the note.
  SELECT
    i."id",
    i."treatmentPlanId",
    i."fromTooth",
    i."toTooth",
    CAST(btrim(i."value") AS INTEGER) AS "noteStep",
    CASE
      WHEN replace(btrim(i."note"), ',', '.') ~ '^\.' THEN '0' || replace(btrim(i."note"), ',', '.')
      ELSE replace(btrim(i."note"), ',', '.')
    END AS "mm",
    CASE
      WHEN i."fromTooth" / 10 <= 2 THEN p."totalUpperAligners"
      ELSE p."totalLowerAligners"
    END AS "alignerCount"
  FROM "TreatmentPlanIpr" i
  JOIN "TreatmentPlan" p ON p."id" = i."treatmentPlanId"
  WHERE i."step" IS NULL
    AND btrim(i."value") ~ '^([2-9]|[1-9][0-9]{1,2})$'
    AND replace(btrim(i."note"), ',', '.') ~ '^(0?\.[0-9]{1,2}|1(\.0{1,2})?)$'
),
convertible AS MATERIALIZED (
  SELECT l.*, CAST(l."mm" AS NUMERIC) AS "mmNumber"
  FROM legacy l
  WHERE l."noteStep" >= 1
    AND l."noteStep" <= CASE
      WHEN l."alignerCount" IS NOT NULL AND l."alignerCount" >= 1 THEN l."alignerCount"
      ELSE 99
    END
    AND NOT EXISTS (
      SELECT 1 FROM "TreatmentPlanIpr" o
      WHERE o."treatmentPlanId" = l."treatmentPlanId"
        AND o."fromTooth" = l."fromTooth"
        AND o."toTooth" = l."toTooth"
        AND o."step" = l."noteStep"
    )
)
UPDATE "TreatmentPlanIpr" t
SET "step" = c."noteStep",
    "note" = NULL,
    "value" = c."mm",
    "updatedAt" = NOW()
FROM convertible c
WHERE t."id" = c."id"
  AND c."mmNumber" > 0
  AND c."mmNumber" <= 1;
