import { patientCases } from "./patient-cases";

/**
 * The before/after cases laid end to end, one step per view, for the
 * section that goes through them as the page scrolls
 * (detailed-cases-section.tsx). Nothing here touches the page.
 */
export type Step = { c: number; v: number; start: number; len: number };

/** The smile opens each case and keeps the screen a little longer. */
const FIRST = 1.35;

const sequence: Step[] = [];
let end = 0;
patientCases.forEach((item, c) =>
  item.views.forEach((_, v) => {
    const len = v === 0 ? FIRST : 1;
    sequence.push({ c, v, start: end, len });
    end += len;
  }),
);

export const steps: readonly Step[] = sequence;
/** The length of the whole sequence, in views. */
export const TOTAL = end;

export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));

/** The step at a place in the sequence. */
export function stepAt(d: number) {
  const i = steps.findIndex((s) => d < s.start + s.len);
  return i < 0 ? steps.length - 1 : i;
}

export const stepOf = (c: number, v: number) => steps.findIndex((s) => s.c === c && s.v === v);

/** How much of a case has gone by, 0 to 1. */
export function seenAt(d: number, c: number) {
  const own = steps.filter((s) => s.c === c);
  const from = own[0].start;
  return clamp((d - from) / own.reduce((sum, s) => sum + s.len, 0));
}
