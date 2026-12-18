import {
  IPR_LOWER_ROW,
  IPR_UPPER_ROW,
  formatIprMm,
  iprArchTotals,
  iprHundredths,
  summarizeIprContacts,
  type IprContactSummary,
  type IprRowView,
} from '../../treatment-plans/ipr/ipr-steps.summary';
import {
  TOOTH_BASE_COLOR,
  TOOTH_BASE_OUTLINE,
  type ToothPictures,
} from './order-sheet-teeth';

/**
 * « IPR & étapes » on the order sheet's landscape page (design approved
 * by the owner on 2026-12-18): per arch, one dashed line per aligner step
 * with the amount at each contact, a TOTAL line of yellow pills next to
 * the teeth, and a black bar between the two teeth of each contact. The
 * steps go outward from the teeth: on the upper arch the first step sits
 * just above TOTAL, on the lower arch just below it. Rows recorded before
 * steps existed get their own line, farthest from the teeth.
 *
 * One SVG per arch (so a long list of steps can move the lower arch to the
 * next page instead of overflowing); every number stays real text.
 */

type Lang = 'fr' | 'en';
type Arch = 'upper' | 'lower';

export interface IprChartLabels {
  upperArch: string;
  lowerArch: string;
  /** « IPR total » before the arch total. */
  archTotal: string;
  /** An arch without any contact. */
  none: string;
  /** « Étape », before the step number. */
  step: string;
  /** The line of the rows recorded without a step. */
  noStep: string;
  totalRow: string;
  contact: string;
  /** Legend of the step badge; `{n}` is the step shown. */
  stepLegend: string;
  reduction: string;
}

export interface IprChartRow {
  /** null: the rows recorded before steps existed. */
  step: number | null;
  /** Contact index along the arch row → amount as printed. */
  values: Map<number, string>;
}

/** The sum when every amount is a number; the amounts as typed otherwise. */
function amountOf(values: readonly string[], lang: Lang): string {
  const hundredths = values.map((value) => iprHundredths(value));
  return hundredths.every((h) => h !== null)
    ? formatIprMm(
        hundredths.reduce<number>((sum, h) => sum + (h ?? 0), 0),
        lang,
      )
    : values.map((value) => value.trim()).join(' + ');
}

/**
 * The step lines of one arch, from the teeth outward: steps ascending,
 * then the step-less rows. Two rows of one contact at one step add up.
 */
export function iprChartRows(
  contacts: readonly IprContactSummary[],
  lang: Lang,
): IprChartRow[] {
  const byStep = new Map<number | null, Map<number, string[]>>();
  for (const contact of contacts) {
    for (const entry of contact.entries) {
      const line = byStep.get(entry.step) ?? new Map<number, string[]>();
      line.set(contact.index, [
        ...(line.get(contact.index) ?? []),
        entry.value,
      ]);
      byStep.set(entry.step, line);
    }
  }
  return [...byStep.entries()]
    .sort(([a], [b]) =>
      a === b ? 0 : a === null ? 1 : b === null ? -1 : a - b,
    )
    .map(([step, line]) => ({
      step,
      values: new Map(
        [...line.entries()].map(([index, values]) => [
          index,
          amountOf(values, lang),
        ]),
      ),
    }));
}

/** The amount printed in a contact's yellow pill. */
function contactTotal(contact: IprContactSummary, lang: Lang): string {
  return amountOf(
    contact.entries.map((entry) => entry.value),
    lang,
  );
}

// Geometry, in SVG units (the figure is drawn at ~1 unit per CSS px).
const LABEL_W = 100;
const CELL = 56;
const WIDTH = LABEL_W + 16 * CELL + 4;
const ROW_H = 26;
const TOTAL_H = 32;
const NUM_H = 22;
const TOOTH_H = 76;
const EDGE = 4;

/** Approximate text widths for Jost: digits ≈ 0.56 em, capitals ≈ 0.7 em. */
const textWidth = (text: string, size: number) => text.length * size * 0.56;
const capsWidth = (text: string, size: number, tracking = 0) =>
  text.length * size * (0.7 + tracking);

export interface IprChartOptions {
  entries: readonly IprRowView[];
  lang: Lang;
  labels: IprChartLabels;
  teeth: ToothPictures | null;
  esc: (text: string) => string;
  /** A tooth drawn when its picture is missing (SVG markup). */
  fallbackTooth?: (
    tooth: number,
    x: number,
    y: number,
    width: number,
    height: number,
    upper: boolean,
  ) => string;
}

/** The chart's HTML (both arches and the legend); '' without IPR. */
export function renderIprChart(options: IprChartOptions): string {
  const { entries, lang, labels, esc } = options;
  const contacts = summarizeIprContacts(entries);
  if (contacts.length === 0) return '';
  const totals = iprArchTotals(entries);
  const steps = [
    ...new Set(
      entries.map((e) => e.step).filter((s): s is number => s !== null),
    ),
  ].sort((a, b) => a - b);
  const legendStep = steps[0] ?? 1;

  const arch = (which: Arch) => {
    const own = contacts.filter((contact) => contact.arch === which);
    const title = which === 'upper' ? labels.upperArch : labels.lowerArch;
    const total = own.length
      ? `<span class="ipr-arch-total">${esc(labels.archTotal)} <b>${esc(formatIprMm(totals[which], lang))}&nbsp;mm</b></span>`
      : `<span class="ipr-arch-none">${esc(labels.none)}</span>`;
    return `<div class="ipr-arch">
      <div class="ipr-arch-head"><span class="arch-label">${esc(title)}</span>${total}</div>
      ${own.length ? archSvg(which, own, options) : ''}
    </div>`;
  };

  const legend = `<div class="ipr-legend">
    <span class="ipr-key"><span class="ipr-key-bar"></span>${esc(labels.contact)}</span>
    <span class="ipr-key"><span class="ipr-key-step">${esc(stepLabel(legendStep, labels, lang))}</span>${esc(labels.stepLegend.replace('{n}', String(legendStep)))}</span>
    <span class="ipr-key"><span class="ipr-key-pill">${esc(formatIprMm(40, lang))}</span>${esc(labels.reduction)}</span>
  </div>`;

  return `${arch('upper')}${arch('lower')}${legend}`;
}

function stepLabel(
  step: number | null,
  labels: IprChartLabels,
  lang: Lang,
): string {
  const text = step === null ? labels.noStep : `${labels.step} ${step}`;
  return text.toLocaleUpperCase(lang);
}

function archSvg(
  which: Arch,
  contacts: readonly IprContactSummary[],
  options: IprChartOptions,
): string {
  const { lang, labels, teeth, esc, fallbackTooth } = options;
  const upper = which === 'upper';
  const row = (upper ? IPR_UPPER_ROW : IPR_LOWER_ROW) as readonly number[];
  // From the teeth outward; drawn top to bottom, the upper arch reverses.
  const outward = iprChartRows(contacts, lang);
  const lines = upper ? [...outward].reverse() : outward;
  const stepsH = lines.length * ROW_H;

  const teethTop = upper ? stepsH + TOTAL_H + NUM_H : EDGE;
  const numY = upper ? teethTop - 7 : teethTop + TOOTH_H + 18;
  const totalY = upper
    ? stepsH + TOTAL_H / 2
    : teethTop + TOOTH_H + NUM_H + TOTAL_H / 2;
  const firstLineY = upper
    ? ROW_H / 2
    : teethTop + TOOTH_H + NUM_H + TOTAL_H + ROW_H / 2;
  const height = upper
    ? teethTop + TOOTH_H + EDGE
    : teethTop + TOOTH_H + NUM_H + TOTAL_H + stepsH + EDGE;

  const contactX = (index: number) => LABEL_W + (index + 1) * CELL;
  const parts: string[] = [];

  // Teeth and their numbers.
  row.forEach((tooth, i) => {
    const cellX = LABEL_W + i * CELL;
    const picture = teeth?.(tooth, TOOTH_BASE_COLOR, TOOTH_BASE_OUTLINE);
    if (picture) {
      const w = Math.min(CELL - 6, TOOTH_H * picture.aspect);
      const x = cellX + (CELL - w) / 2;
      const mirror = picture.mirrored
        ? ` transform="matrix(-1 0 0 1 ${(2 * x + w).toFixed(2)} 0)"`
        : '';
      parts.push(
        `<image href="${picture.src}" x="${x.toFixed(2)}" y="${teethTop}" width="${w.toFixed(2)}" height="${TOOTH_H}" preserveAspectRatio="none"${mirror} />`,
      );
    } else if (fallbackTooth) {
      parts.push(fallbackTooth(tooth, cellX, teethTop, CELL, TOOTH_H, upper));
    }
    parts.push(
      `<text x="${cellX + CELL / 2}" y="${numY}" class="ic-num">${tooth}</text>`,
    );
  });
  // The midline between the central incisors.
  const midX = LABEL_W + 8 * CELL;
  parts.push(
    `<line x1="${midX}" y1="${teethTop + 4}" x2="${midX}" y2="${teethTop + TOOTH_H - 4}" class="ic-mid" />`,
  );

  // A black bar between the two teeth of each contact, over the crowns.
  const barH = TOOTH_H * 0.36;
  const barY = upper ? teethTop + TOOTH_H * 0.52 : teethTop + TOOTH_H * 0.12;
  for (const contact of contacts) {
    parts.push(
      `<rect x="${contactX(contact.index) - 3.5}" y="${barY.toFixed(1)}" width="7" height="${barH.toFixed(1)}" rx="3.5" class="ic-bar" />`,
    );
  }

  const dashed = (y: number, from: number) =>
    `<line x1="${from}" y1="${y}" x2="${WIDTH - 2}" y2="${y}" class="ic-dash" />`;

  // TOTAL: a yellow pill per contact.
  const totalLabel = labels.totalRow.toLocaleUpperCase(lang);
  parts.push(
    dashed(totalY, 2 + capsWidth(totalLabel, 10, 0.18) + 10),
    `<text x="2" y="${totalY + 3.5}" class="ic-total-label">${esc(totalLabel)}</text>`,
  );
  for (const contact of contacts) {
    const text = contactTotal(contact, lang);
    const w = textWidth(text, 13) + 20;
    const x = contactX(contact.index);
    parts.push(
      `<rect x="${(x - w / 2).toFixed(1)}" y="${totalY - 11}" width="${w.toFixed(1)}" height="22" rx="11" class="ic-pill" />`,
      `<text x="${x}" y="${totalY + 4.5}" class="ic-pill-text">${esc(text)}</text>`,
    );
  }

  // One line per step: its badge, then the amount at each contact.
  lines.forEach((line, k) => {
    const y = firstLineY + k * ROW_H;
    const label = stepLabel(line.step, labels, lang);
    const badgeW = capsWidth(label, 10.5, 0.06) + 14;
    const legacy = line.step === null ? ' legacy' : '';
    parts.push(
      dashed(y, badgeW + 10),
      `<rect x="1" y="${y - 10}" width="${badgeW.toFixed(1)}" height="20" rx="5" class="ic-step${legacy}" />`,
      `<text x="${(1 + badgeW / 2).toFixed(1)}" y="${y + 3.8}" class="ic-step-text${legacy}">${esc(label)}</text>`,
    );
    for (const [index, text] of line.values) {
      const x = contactX(index);
      const w = textWidth(text, 14) + 12;
      parts.push(
        `<rect x="${(x - w / 2).toFixed(1)}" y="${y - 10}" width="${w.toFixed(1)}" height="20" class="ic-knock" />`,
        `<text x="${x}" y="${y + 5}" class="ic-val">${esc(text)}</text>`,
      );
    }
  });

  return `<svg viewBox="0 0 ${WIDTH} ${height}" class="ipr-svg" role="img">${parts.join('')}</svg>`;
}
