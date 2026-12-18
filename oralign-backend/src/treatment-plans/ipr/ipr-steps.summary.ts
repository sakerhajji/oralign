import { IPR_MAX_HUNDREDTHS, iprArchOf, type IprArch } from './ipr-steps.rules';

/**
 * Read-side views of a plan's IPR rows for documents (the order sheet
 * PDF): totals per contact and per arch, and the « IPR by step » list
 * the clinic follows at the chair. Pure; the app mirrors it in
 * lib/orders/ipr-steps.ts.
 */

export interface IprRowView {
  fromTooth: number;
  toTooth: number;
  value: string;
  step: number | null;
  note: string | null;
}

/** FDI chart rows, patient's right on the left (the app's render order). */
export const IPR_UPPER_ROW = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
] as const;
export const IPR_LOWER_ROW = [
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
] as const;

/**
 * Where a contact sits on the chart: its teeth in render order (left,
 * right), its arch, and its index along the row (for sorting). null for
 * two teeth that are not neighbours on a row.
 */
export function iprContactPlace(
  toothA: number,
  toothB: number,
): { left: number; right: number; arch: IprArch; index: number } | null {
  for (const row of [IPR_UPPER_ROW, IPR_LOWER_ROW] as const) {
    const a = (row as readonly number[]).indexOf(toothA);
    const b = (row as readonly number[]).indexOf(toothB);
    if (a < 0 || b < 0 || Math.abs(a - b) !== 1) continue;
    const index = Math.min(a, b);
    return {
      left: row[index],
      right: row[index + 1],
      arch: iprArchOf(toothA),
      index,
    };
  }
  return null;
}

/**
 * A stored amount in hundredths of a mm, leniently ("0,3", ".25",
 * "0.20"); null for text that is not a plain number (legacy rows may
 * hold anything). Rounded to the hundredth.
 */
export function iprHundredths(value: string): number | null {
  let text = value.trim().replace(',', '.');
  if (text.startsWith('.')) text = `0${text}`;
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  return Math.round(Number(text) * 100);
}

/** "0,4" (fr) / "0.4" (en), "0,25", "1": two decimals at most, no trailing zero. */
export function formatIprMm(hundredths: number, lang: 'fr' | 'en'): string {
  const text = (hundredths / 100).toFixed(2).replace(/\.?0+$/, '');
  return lang === 'fr' ? text.replace('.', ',') : text;
}

/** A stored amount for display: formatted when numeric, as typed otherwise. */
export function displayIprValue(value: string, lang: 'fr' | 'en'): string {
  const hundredths = iprHundredths(value);
  return hundredths === null ? value.trim() : formatIprMm(hundredths, lang);
}

export interface IprContactSummary {
  left: number;
  right: number;
  arch: IprArch;
  index: number;
  /** Steps ascending, the step-less (legacy) rows last. */
  entries: IprRowView[];
  /** Sum of the numeric amounts, in hundredths. */
  totalHundredths: number;
}

/** Steps ascending, no step (legacy) last. */
const compareSteps = (a: number | null, b: number | null): number => {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
};

/** Contacts in chart order (upper row then lower, left to right). */
/**
 * A row as displayed. An early client stored some step-less rows with the
 * two fields swapped (the stage in `value`, the mm in `note`: "12" /
 * "0.3"); those read the right way round, as the app always showed them
 * (lib/orders/ipr-steps.ts readIprRow).
 */
export function readIprRow<R extends IprRowView>(row: R): R {
  const note = row.note?.trim();
  if (row.step !== null || !note) return row;
  const asValue = iprHundredths(row.value);
  const asNote = iprHundredths(note);
  // More than a reduction can be (1 mm) in « value », a valid amount in
  // « note »: the step and the amount were swapped.
  return asValue !== null &&
    asNote !== null &&
    asValue > IPR_MAX_HUNDREDTHS &&
    asNote <= IPR_MAX_HUNDREDTHS
    ? { ...row, value: note, note: row.value.trim() }
    : row;
}

export function summarizeIprContacts(
  rows: readonly IprRowView[],
): IprContactSummary[] {
  const contacts = new Map<string, IprContactSummary>();
  for (const stored of rows) {
    const row = readIprRow(stored);
    const place = iprContactPlace(row.fromTooth, row.toTooth);
    if (!place) continue;
    const key = `${place.left}|${place.right}`;
    const contact = contacts.get(key) ?? {
      ...place,
      entries: [],
      totalHundredths: 0,
    };
    contact.entries.push(row);
    contact.totalHundredths += iprHundredths(row.value) ?? 0;
    contacts.set(key, contact);
  }
  const archRank = (arch: IprArch) => (arch === 'upper' ? 0 : 1);
  return [...contacts.values()]
    .map((contact) => ({
      ...contact,
      entries: contact.entries.sort((a, b) => compareSteps(a.step, b.step)),
    }))
    .sort((a, b) => archRank(a.arch) - archRank(b.arch) || a.index - b.index);
}

export interface IprStepGroup {
  /** null = the rows recorded before steps existed. */
  step: number | null;
  items: Array<{
    left: number;
    right: number;
    arch: IprArch;
    value: string;
    note: string | null;
  }>;
}

/** The chair list: steps ascending, then the step-less rows; contacts in chart order. */
export function groupIprByStep(rows: readonly IprRowView[]): IprStepGroup[] {
  const groups = new Map<number | null, IprStepGroup>();
  for (const contact of summarizeIprContacts(rows)) {
    for (const entry of contact.entries) {
      const group = groups.get(entry.step) ?? { step: entry.step, items: [] };
      group.items.push({
        left: contact.left,
        right: contact.right,
        arch: contact.arch,
        value: entry.value,
        note: entry.note,
      });
      groups.set(entry.step, group);
    }
  }
  return [...groups.values()].sort((a, b) => compareSteps(a.step, b.step));
}

/** Total amount per arch, in hundredths. */
export function iprArchTotals(
  rows: readonly IprRowView[],
): Record<IprArch, number> {
  const totals: Record<IprArch, number> = { upper: 0, lower: 0 };
  for (const contact of summarizeIprContacts(rows)) {
    totals[contact.arch] += contact.totalHundredths;
  }
  return totals;
}
