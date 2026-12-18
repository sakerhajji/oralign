import type { Prisma } from '@prisma/client';
import { BadRequestException } from '../../common/exceptions/app.exception';

/**
 * IPR by aligner step: the rules the planner's contact editor is held to
 * (TreatmentPlanIprService.replaceContact). A contact (two adjacent
 * teeth) holds one entry per aligner step — "0.3 mm at step 12, 0.1 mm
 * at step 19" — and its total is the sum of its entries. Pure, so the
 * specs pin every rule without a database. The frontend mirrors them in
 * lib/orders/ipr-steps.ts; the server stays the judge.
 */

/** One entry removes at most 1.00 mm (in hundredths of a millimetre). */
export const IPR_MAX_HUNDREDTHS = 100;

/** Highest step accepted while the plan does not know its aligner count. */
export const IPR_STEP_FALLBACK_MAX = 99;

/** Ceiling of the DTO, far above any real aligner count. */
export const IPR_STEP_ABSOLUTE_MAX = 999;

/** More entries than this on one contact is a client bug, not a plan. */
export const IPR_MAX_ENTRIES_PER_CONTACT = 30;

/** Legacy free-text note, kept on step-less rows. */
export const IPR_NOTE_MAX_LENGTH = 120;

/** Stable error codes, translated by the frontend. */
export const IPR_ERROR = {
  CONTACT_INVALID: 'IPR_CONTACT_INVALID',
  VALUE_INVALID: 'IPR_VALUE_INVALID',
  STEP_OUT_OF_RANGE: 'IPR_STEP_OUT_OF_RANGE',
  STEP_DUPLICATE: 'IPR_STEP_DUPLICATE',
  UNSTAGED_DUPLICATE: 'IPR_UNSTAGED_DUPLICATE',
  /** A plan total below an IPR step the plan already holds. */
  STEPS_ABOVE_TOTAL: 'IPR_STEPS_ABOVE_TOTAL',
} as const;

/**
 * Stable read order of IPR rows: contact by contact, the step-less
 * (legacy) row first, then the steps ascending. Shared by every reader.
 */
export const IPR_ROW_ORDER: Prisma.TreatmentPlanIprOrderByWithRelationInput[] =
  [
    { fromTooth: 'asc' },
    { toTooth: 'asc' },
    { step: { sort: 'asc', nulls: 'first' } },
  ];

export type IprArch = 'upper' | 'lower';

/** FDI quadrants 1-2 are the upper arch, 3-4 the lower one. */
export function iprArchOf(tooth: number): IprArch {
  return Math.floor(tooth / 10) <= 2 ? 'upper' : 'lower';
}

/**
 * Highest step a contact of `arch` accepts: the plan's aligner count for
 * that arch when it is set, else IPR_STEP_FALLBACK_MAX. Steps are 1-based.
 */
export function iprStepLimit(
  plan: {
    totalUpperAligners: number | null;
    totalLowerAligners: number | null;
  },
  arch: IprArch,
): number {
  const total =
    arch === 'upper' ? plan.totalUpperAligners : plan.totalLowerAligners;
  return total != null && total >= 1 ? total : IPR_STEP_FALLBACK_MAX;
}

/**
 * Refuses an aligner total smaller than the highest IPR step of its arch:
 * the IPR at that step would point at an aligner the plan no longer has,
 * and its contact could not be saved again (every save re-checks the
 * steps against the total). 400 IPR_STEPS_ABOVE_TOTAL with the arch, the
 * highest step and the refused total, so the form says what to fix.
 * `undefined` / null totals are not being changed: nothing to check.
 */
export function assertTotalsCoverIprSteps(
  totals: {
    totalUpperAligners?: number | null;
    totalLowerAligners?: number | null;
  },
  rows: readonly { fromTooth: number; step: number | null }[],
): void {
  for (const arch of ['upper', 'lower'] as const) {
    const total =
      arch === 'upper' ? totals.totalUpperAligners : totals.totalLowerAligners;
    if (total == null) continue;
    let highest = 0;
    for (const row of rows) {
      if (row.step !== null && iprArchOf(row.fromTooth) === arch) {
        highest = Math.max(highest, row.step);
      }
    }
    if (highest > total) {
      throw new BadRequestException(
        `The IPR goes up to step ${highest} on the ${arch} arch: the total cannot be lower.`,
        IPR_ERROR.STEPS_ABOVE_TOTAL,
        { arch, step: highest, total },
      );
    }
  }
}

/**
 * Rejects anything but two teeth in contact: neighbours in the same
 * quadrant, or the two midline pairs 11|21 and 41|31.
 */
export function assertIprContact(fromTooth: number, toTooth: number): void {
  if (fromTooth === toTooth) {
    throw new BadRequestException(
      'IPR contacts must be between two DIFFERENT teeth.',
      IPR_ERROR.CONTACT_INVALID,
    );
  }
  const quadrant = (n: number) => Math.floor(n / 10);
  const sameQuadrant =
    quadrant(fromTooth) === quadrant(toTooth) &&
    Math.abs(fromTooth - toTooth) === 1;
  const pair = [fromTooth, toTooth].sort((x, y) => x - y).join('-');
  const midline = pair === '11-21' || pair === '31-41';
  if (!sameQuadrant && !midline) {
    throw new BadRequestException(
      `IPR contact ${fromTooth}–${toTooth} isn't between adjacent teeth.`,
      IPR_ERROR.CONTACT_INVALID,
    );
  }
}

/**
 * An amount as stored: "0,3" → "0.3", ".25" → "0.25", "0.30" stays
 * "0.30" (trailing zeros round-trip, the team sees its own input back).
 * null unless 0 < mm ≤ 1.00 with at most two decimals.
 */
export function normalizeIprMm(
  raw: string,
): { value: string; hundredths: number } | null {
  let text = raw.trim().replace(',', '.');
  if (text.startsWith('.')) text = `0${text}`;
  const match = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const whole = Number(match[1]);
  const decimals = match[2] ?? '';
  const hundredths = whole * 100 + Number(decimals.padEnd(2, '0'));
  if (hundredths <= 0 || hundredths > IPR_MAX_HUNDREDTHS) return null;
  return {
    value: decimals ? `${whole}.${decimals}` : String(whole),
    hundredths,
  };
}

export interface IprEntryInput {
  step?: number | null;
  value: string;
  note?: string | null;
}

export interface IprStoredEntry {
  step: number | null;
  value: string;
  note: string | null;
}

const trimmedNote = (note: string | null | undefined): string | null => {
  const text = note?.trim() ?? '';
  return text.length > 0 ? text : null;
};

/**
 * The rows a contact will hold after a replace, or a 400 with a stable
 * code. Rules:
 *   • an amount is 0 < mm ≤ 1.00, two decimals at most;
 *   • a step is an integer from 1 to `stepLimit` and appears once;
 *   • at most one entry without a step (the legacy row).
 * A step-less entry identical (amount and note) to a step-less row the
 * contact already holds is kept verbatim, even when its amount predates
 * these rules ("0" was the old "step only" marker): saving a contact
 * must never force the planner to rewrite a legacy row first. Likewise a
 * step entry the contact already holds unchanged (same step and amount)
 * is kept even above `stepLimit` (a total lowered before the totals
 * were checked against the IPR): only new or changed steps must fit.
 */
export function validateIprEntries(
  entries: readonly IprEntryInput[],
  context: { stepLimit: number; existing: readonly IprStoredEntry[] },
): IprStoredEntry[] {
  const seenSteps = new Set<number>();
  let unstaged = 0;
  return entries.map((entry): IprStoredEntry => {
    const step = entry.step ?? null;
    const note = trimmedNote(entry.note);
    if (step === null) {
      unstaged += 1;
      if (unstaged > 1) {
        throw new BadRequestException(
          'A contact holds at most one IPR entry without a step.',
          IPR_ERROR.UNSTAGED_DUPLICATE,
        );
      }
    } else {
      const keptAsIs =
        Number.isInteger(step) &&
        context.existing.some(
          (row) => row.step === step && row.value.trim() === entry.value.trim(),
        );
      if (
        !Number.isInteger(step) ||
        step < 1 ||
        (step > context.stepLimit && !keptAsIs)
      ) {
        throw new BadRequestException(
          `IPR step must be a whole number from 1 to ${context.stepLimit}.`,
          IPR_ERROR.STEP_OUT_OF_RANGE,
          { max: context.stepLimit, step },
        );
      }
      if (seenSteps.has(step)) {
        throw new BadRequestException(
          `Step ${step} appears twice on this contact.`,
          IPR_ERROR.STEP_DUPLICATE,
          { step },
        );
      }
      seenSteps.add(step);
    }

    const rawValue = entry.value.trim();
    const keptLegacy =
      step === null &&
      context.existing.some(
        (row) =>
          row.step === null &&
          row.value.trim() === rawValue &&
          trimmedNote(row.note) === note,
      );
    if (keptLegacy) return { step: null, value: rawValue, note };

    const amount = normalizeIprMm(rawValue);
    if (!amount) {
      throw new BadRequestException(
        `IPR amount "${rawValue}" must be more than 0 and at most 1 mm, with two decimals at most.`,
        IPR_ERROR.VALUE_INVALID,
      );
    }
    return { step, value: amount.value, note };
  });
}
