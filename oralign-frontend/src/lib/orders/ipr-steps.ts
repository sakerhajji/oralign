/**
 * IPR by aligner step: the pure rules behind the treatment odontogram's
 * contact editor, its chart labels and the « IPR by step » list.
 *
 * A contact (two neighbouring teeth) may carry several amounts, each done
 * at one aligner step: 12|11 → 0.3 mm at step 12 + 0.1 mm at step 19,
 * total 0.4 mm. A row written before steps existed has no step (null) and
 * may hold a free note; it is shown as it is and never turned into a step
 * behind the planner's back.
 *
 * Self-contained on purpose (no app imports) so `node --test` can load it;
 * the chart rows must match components/orders/wizard/tooth-contacts.ts
 * (the test checks it). The backend mirrors the amount and step rules in
 * src/treatment-plans/ipr/ipr-steps.rules.ts.
 */

export type IprArch = 'upper' | 'lower';
export type IprLang = 'en' | 'fr';

/** Chart rows, patient's right on the left (the odontogram's render order). */
export const IPR_UPPER_ROW: readonly number[] = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
];
export const IPR_LOWER_ROW: readonly number[] = [
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
];

/** Quick picks of the amount field, in mm. */
export const IPR_MM_CHIPS = ['0.1', '0.2', '0.25', '0.3', '0.4', '0.5'] as const;
/** 1.0 mm, in hundredths: the most one entry may remove. */
export const IPR_MAX_HUNDREDTHS = 100;
/** Step bound while the plan's aligner count is not known yet. */
export const IPR_STEP_FALLBACK_MAX = 99;

export interface IprRowLike {
  fromTooth: number;
  toTooth: number;
  value: string;
  step?: number | null;
  note?: string | null;
}

/** Where a contact sits on the chart. */
export interface IprContactPlace {
  /** Its teeth in render order: "left|right" names the contact. */
  left: number;
  right: number;
  /** The odontogram's key for the contact: the right tooth. */
  anchor: number;
  arch: IprArch;
  /** Position along the row, for sorting (0 = 18|17 or 48|47). */
  index: number;
}

function placeIn(
  row: readonly number[],
  arch: IprArch,
  toothA: number,
  toothB: number,
): IprContactPlace | null {
  const a = row.indexOf(toothA);
  const b = row.indexOf(toothB);
  if (a < 0 || b < 0 || Math.abs(a - b) !== 1) return null;
  const index = Math.min(a, b);
  return { left: row[index], right: row[index + 1], anchor: row[index + 1], arch, index };
}

/** The contact of two teeth, whichever order they come in; null if not neighbours. */
export function iprContactPlace(toothA: number, toothB: number): IprContactPlace | null {
  return (
    placeIn(IPR_UPPER_ROW, 'upper', toothA, toothB) ??
    placeIn(IPR_LOWER_ROW, 'lower', toothA, toothB)
  );
}

/** The contact an odontogram slot key stands for; null for 18, 48 or a stranger. */
export function iprContactFromAnchor(anchor: number): IprContactPlace | null {
  for (const [row, arch] of [
    [IPR_UPPER_ROW, 'upper'],
    [IPR_LOWER_ROW, 'lower'],
  ] as const) {
    const at = row.indexOf(anchor);
    if (at > 0) return placeIn(row, arch, row[at - 1], anchor);
  }
  return null;
}

/** "12|11": the contact named by its teeth in chart order. */
export function iprContactLabel(place: Pick<IprContactPlace, 'left' | 'right'>): string {
  return `${place.left}|${place.right}`;
}

/** Every contact of the chart, upper row first, left to right. */
export function allIprContacts(): IprContactPlace[] {
  const contacts: IprContactPlace[] = [];
  for (const [row, arch] of [
    [IPR_UPPER_ROW, 'upper'],
    [IPR_LOWER_ROW, 'lower'],
  ] as const) {
    for (let i = 1; i < row.length; i += 1) {
      const place = placeIn(row, arch, row[i - 1], row[i]);
      if (place) contacts.push(place);
    }
  }
  return contacts;
}

// ─── Amounts ──────────────────────────────────────────────────────────────

/**
 * A stored amount in hundredths of a mm, leniently ("0,3", ".25",
 * "0.20"); null for text that is not a plain number (an old row may hold
 * anything). Rounded to the hundredth.
 */
export function iprHundredths(value: string | null | undefined): number | null {
  if (value == null) return null;
  let text = value.trim().replace(',', '.');
  if (text.startsWith('.')) text = `0${text}`;
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
}

/** 40 → "0,4" (fr) / "0.4" (en); two decimals at most, no trailing zero. */
export function formatIprMm(hundredths: number, lang: IprLang): string {
  const text = (hundredths / 100).toFixed(2).replace(/\.?0+$/, '');
  return lang === 'fr' ? text.replace('.', ',') : text;
}

export type IprMmProblem = 'empty' | 'format' | 'precision' | 'zero' | 'tooLarge';

/**
 * A typed amount: comma or dot, at most two decimals, more than 0 and at
 * most 1 mm. `value` is what is sent ("0.25", "0.3", "1").
 */
export function parseIprMm(
  raw: string,
): { ok: true; hundredths: number; value: string } | { ok: false; problem: IprMmProblem } {
  let text = raw.trim().replace(',', '.');
  if (text === '') return { ok: false, problem: 'empty' };
  if (text.startsWith('.')) text = `0${text}`;
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return { ok: false, problem: 'format' };
  const [, whole, decimals = ''] = match;
  if (decimals.length > 2) return { ok: false, problem: 'precision' };
  if (whole.length > 2) return { ok: false, problem: 'tooLarge' };
  const hundredths = Number(whole) * 100 + Number(decimals.padEnd(2, '0'));
  if (hundredths === 0) return { ok: false, problem: 'zero' };
  if (hundredths > IPR_MAX_HUNDREDTHS) return { ok: false, problem: 'tooLarge' };
  return { ok: true, hundredths, value: formatIprMm(hundredths, 'en') };
}

// ─── Rows → views ─────────────────────────────────────────────────────────

/** One entry of a contact, as read for display. */
export interface IprEntryView<R extends IprRowLike = IprRowLike> {
  /** The row as stored (sent back untouched to keep an old row). */
  row: R;
  step: number | null;
  /** The amount in hundredths; null when it is not a number. */
  hundredths: number | null;
  /** The amount as stored (after the swap below), for text that is not a number. */
  mm: string;
  /** Free note of a row written before steps; null otherwise. */
  note: string | null;
}

/**
 * A row as displayed. An early client stored some step-less rows with
 * the two fields swapped (the stage in `value`, the mm in `note`: "12" /
 * "0.3"); those read the right way round, as the chart always showed them.
 */
export function readIprRow<R extends IprRowLike>(row: R): IprEntryView<R> {
  const step = row.step ?? null;
  const note = row.note?.trim() ? row.note.trim() : null;
  if (step === null && note !== null) {
    const asValue = iprHundredths(row.value);
    const asNote = iprHundredths(note);
    // More than a reduction can be (1 mm) in « value », a valid amount in
    // « note »: the step and the amount were swapped.
    if (
      asValue !== null &&
      asNote !== null &&
      asValue > IPR_MAX_HUNDREDTHS &&
      asNote <= IPR_MAX_HUNDREDTHS
    ) {
      return { row, step, hundredths: asNote, mm: note, note: row.value.trim() };
    }
  }
  return { row, step, hundredths: iprHundredths(row.value), mm: row.value.trim(), note };
}

/** Steps ascending, no step (an old row) last. */
export function compareIprSteps(a: number | null, b: number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

export interface IprContactGroup<R extends IprRowLike = IprRowLike> extends IprContactPlace {
  /** Steps ascending, the step-less row last. */
  entries: IprEntryView<R>[];
  /** Sum of the numeric amounts, in hundredths. */
  totalHundredths: number;
}

/** Contacts keyed by their odontogram anchor, in chart order. */
export function groupIprByContact<R extends IprRowLike>(
  rows: readonly R[],
): Map<number, IprContactGroup<R>> {
  const byAnchor = new Map<number, IprContactGroup<R>>();
  for (const row of rows) {
    const place = iprContactPlace(row.fromTooth, row.toTooth);
    if (!place) continue;
    const group = byAnchor.get(place.anchor) ?? { ...place, entries: [], totalHundredths: 0 };
    const entry = readIprRow(row);
    group.entries.push(entry);
    group.totalHundredths += entry.hundredths ?? 0;
    byAnchor.set(place.anchor, group);
  }
  const archRank = (arch: IprArch) => (arch === 'upper' ? 0 : 1);
  const sorted = [...byAnchor.values()].sort(
    (a, b) => archRank(a.arch) - archRank(b.arch) || a.index - b.index,
  );
  for (const group of sorted) {
    group.entries.sort((a, b) => compareIprSteps(a.step, b.step));
  }
  return new Map(sorted.map((group) => [group.anchor, group]));
}

export interface IprStepGroup<R extends IprRowLike = IprRowLike> {
  /** null = the rows written before steps existed. */
  step: number | null;
  /** The contacts of this step in chart order (upper row first). */
  items: Array<{ place: IprContactPlace; entry: IprEntryView<R> }>;
  /** Sum of this step's numeric amounts, in hundredths. */
  totalHundredths: number;
}

/** The chair list: steps ascending, then the step-less rows. */
export function groupIprByStep<R extends IprRowLike>(rows: readonly R[]): IprStepGroup<R>[] {
  const byStep = new Map<number | null, IprStepGroup<R>>();
  for (const group of groupIprByContact(rows).values()) {
    const place: IprContactPlace = {
      left: group.left,
      right: group.right,
      anchor: group.anchor,
      arch: group.arch,
      index: group.index,
    };
    for (const entry of group.entries) {
      const stepGroup = byStep.get(entry.step) ?? {
        step: entry.step,
        items: [],
        totalHundredths: 0,
      };
      stepGroup.items.push({ place, entry });
      stepGroup.totalHundredths += entry.hundredths ?? 0;
      byStep.set(entry.step, stepGroup);
    }
  }
  return [...byStep.values()].sort((a, b) => compareIprSteps(a.step, b.step));
}

/** Total amount per arch, in hundredths. */
export function iprArchTotals(rows: readonly IprRowLike[]): Record<IprArch, number> {
  const totals: Record<IprArch, number> = { upper: 0, lower: 0 };
  for (const group of groupIprByContact(rows).values()) {
    totals[group.arch] += group.totalHundredths;
  }
  return totals;
}

// ─── Steps ────────────────────────────────────────────────────────────────

/**
 * Highest step of an arch: its aligner count once the plan has one, else
 * 1..99 (the same bound the server applies).
 */
export function iprStepLimit(
  plan: { totalUpperAligners?: number | null; totalLowerAligners?: number | null },
  arch: IprArch,
): { max: number; known: boolean } {
  const total = arch === 'upper' ? plan.totalUpperAligners : plan.totalLowerAligners;
  return typeof total === 'number' && Number.isInteger(total) && total >= 1
    ? { max: total, known: true }
    : { max: IPR_STEP_FALLBACK_MAX, known: false };
}

/**
 * The step an old row's note names, offered as a one-tap suggestion: only
 * a bare whole number ("5") within the arch's range. Anything else ("S5",
 * "after 4") stays a note for the planner to read.
 */
export function iprNoteStep(note: string | null | undefined, max: number): number | null {
  const text = note?.trim() ?? '';
  if (!/^\d{1,3}$/.test(text)) return null;
  const step = Number(text);
  return step >= 1 && step <= max ? step : null;
}

export type IprDraftProblem = 'stepRequired' | 'stepRange' | 'stepTaken' | IprMmProblem;

/** Checks the editor's fields before a save; the server checks them again. */
export function validateIprDraft(
  draft: { step: string; mm: string },
  context: { max: number; takenSteps: readonly number[] },
):
  | { ok: true; step: number; value: string }
  | { ok: false; field: 'step' | 'mm'; problem: IprDraftProblem } {
  const stepText = draft.step.trim();
  if (stepText === '') return { ok: false, field: 'step', problem: 'stepRequired' };
  const step = Number(stepText);
  if (!/^\d+$/.test(stepText) || step < 1 || step > context.max) {
    return { ok: false, field: 'step', problem: 'stepRange' };
  }
  if (context.takenSteps.includes(step)) {
    return { ok: false, field: 'step', problem: 'stepTaken' };
  }
  const mm = parseIprMm(draft.mm);
  if (!mm.ok) return { ok: false, field: 'mm', problem: mm.problem };
  return { ok: true, step, value: mm.value };
}

/** One entry as sent to `PUT …/iprs/:from/:to`. */
export interface IprEntryInput {
  step: number | null;
  value: string;
  note: string | null;
}

/** The current entries as sent back: an old row exactly as stored. */
export function iprEntryInputs(entries: readonly IprEntryView[]): IprEntryInput[] {
  return entries.map(({ row }) => ({
    step: row.step ?? null,
    value: row.value,
    note: row.note ?? null,
  }));
}
