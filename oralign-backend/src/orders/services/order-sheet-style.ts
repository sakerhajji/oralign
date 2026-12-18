import * as fs from 'fs';
import * as path from 'path';

/**
 * The order sheet's look (owner's reference PDF, 2026-12-18): Jost, white
 * cards with a warm beige band and a yellow dot, small spaced capitals for
 * labels, the brand yellow (#feca16, the logo's) for accents.
 *
 * Page furniture, as Chromium prints it:
 * - every page's content sits in a `table.flow`; its <thead> holds the
 *   running head, which Chromium repeats at the top of every page;
 * - on page 1 the masthead is pulled up over that running head and covers
 *   it (white, above it), so page 1 shows only the masthead;
 * - the footer (company line, date, « Page n / N ») is Puppeteer's
 *   footer template, the only place that knows the page numbers;
 * - `.sheet-landscape` content prints on landscape pages (the IPR chart).
 *
 * RUNHEAD_MM is the running head's height: the masthead's negative margin
 * must cover exactly that.
 */
const RUNHEAD_MM = 23;

const INK = '#141414';
const MUTED = '#8c8678';
const LINE = '#e6e0d2';
const SOFT_LINE = '#efebe1';
const BAND = '#f7f5ef';
const YELLOW = '#feca16';

let fontFaceCache: string | undefined;

/**
 * Jost, embedded (the same latin variable file as the website,
 * assets/fonts/jost-latin.woff2): the PDF looks the same on every server.
 * Missing file: '' and the sheet falls back to DejaVu Sans.
 */
export function sheetFontFace(): string {
  if (fontFaceCache !== undefined) return fontFaceCache;
  try {
    const data = fs
      .readFileSync(
        path.join(process.cwd(), 'assets', 'fonts', 'jost-latin.woff2'),
      )
      .toString('base64');
    fontFaceCache = `@font-face{font-family:Jost;font-style:normal;font-weight:100 900;src:url(data:font/woff2;base64,${data}) format('woff2');}`;
  } catch {
    fontFaceCache = '';
  }
  return fontFaceCache;
}

const FONT_STACK = `Jost, "DejaVu Sans", Arial, sans-serif`;

/** The stylesheet of the sheet (fonts included). */
export function orderSheetCss(): string {
  return `${sheetFontFace()}
@page { size: A4; margin: 0 11mm 14mm; }
@page landscape { size: A4 landscape; margin: 0 11mm 14mm; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; color: ${INK}; background: #ffffff; font-family: ${FONT_STACK}; font-size: 10px; line-height: 1.4; }

/* ── Flow and running head ── */
table.flow { width: 100%; border-collapse: collapse; border-spacing: 0; }
table.flow > thead > tr > td, table.flow > tbody > tr > td { padding: 0; vertical-align: top; }
.sheet-landscape { page: landscape; }
.runhead { height: ${RUNHEAD_MM}mm; padding-top: 8.5mm; }
.runhead-bar {
  position: relative; display: flex; align-items: flex-end; justify-content: space-between; gap: 6mm;
  height: 10.5mm; padding-bottom: 1.8mm; border-bottom: 1px solid #1c1c1c;
}
.runhead-bar::after { content: ''; position: absolute; left: 0; bottom: -2px; width: 17mm; height: 3px; background: ${YELLOW}; }
.runhead-logo { height: 8.4mm; width: auto; display: block; }
.runhead-name { font-size: 13px; font-weight: 600; letter-spacing: .2em; }
.runhead-text { min-width: 0; font-size: 8.6px; color: ${MUTED}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.runhead-text b { color: ${INK}; font-weight: 600; letter-spacing: .06em; margin-right: 3mm; }

/* ── Page 1 masthead (covers the running head) ── */
/* The white box covers the running head on page 1; its shadow covers the
   anti-aliased edges of what lies under it. */
.masthead { position: relative; z-index: 2; background: #ffffff; box-shadow: 0 0 0 2.5mm #ffffff; margin-top: -${RUNHEAD_MM}mm; padding-top: 9mm; }
.mast-row { display: flex; align-items: center; gap: 4.6mm; padding-bottom: 3.4mm; }
.mast-logo { flex: 0 0 31mm; }
.mast-logo img { width: 29mm; max-height: 21mm; object-fit: contain; display: block; }
.mast-logo-name { font-size: 17px; font-weight: 600; letter-spacing: .2em; }
.mast-divider { flex: 0 0 1px; align-self: stretch; background: #e3ddcf; }
.mast-title-block { flex: 1 1 auto; min-width: 0; }
.mast-kicker { font-size: 7.4px; font-weight: 500; letter-spacing: .3em; text-transform: uppercase; color: ${MUTED}; }
.mast-title { margin: 1.2mm 0 2mm; font-size: 21px; font-weight: 500; letter-spacing: .05em; line-height: 1.05; text-transform: uppercase; white-space: nowrap; }
.status {
  display: inline-flex; align-items: center; gap: 1.6mm; padding: .9mm 3mm; border-radius: 999px;
  background: ${INK}; color: #ffffff; font-size: 8px; font-weight: 500; letter-spacing: .02em;
}
.status::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: ${YELLOW}; }
.mast-meta { flex: 0 1 auto; min-width: 0; display: flex; flex-direction: column; align-items: flex-end; gap: 1.7mm; }
.meta-row { display: flex; align-items: baseline; justify-content: flex-end; gap: 2.6mm; max-width: 64mm; }
.meta-row .k { flex: 0 0 auto; font-size: 7px; letter-spacing: .2em; text-transform: uppercase; color: ${MUTED}; }
.meta-row .v { min-width: 0; font-size: 10.4px; font-weight: 600; text-align: right; overflow-wrap: anywhere; }
.mast-qr { flex: 0 0 21mm; text-align: center; }
.mast-qr svg { width: 21mm; height: 21mm; display: block; }
.mast-qr-cap { margin-top: .6mm; font-size: 6px; letter-spacing: .12em; text-transform: uppercase; color: ${MUTED}; white-space: nowrap; }
.mast-rule { position: relative; border-bottom: 1.3px solid #1c1c1c; }
.mast-rule::before { content: ''; position: absolute; left: 0; bottom: -1.3px; width: 31mm; height: 3.4px; background: ${YELLOW}; }

/* ── Cards ── */
.card {
  margin-top: 4mm; border: 1px solid ${LINE}; border-radius: 9px; overflow: hidden; background: #ffffff;
  break-inside: avoid; page-break-inside: avoid;
}
.card.split { break-inside: auto; page-break-inside: auto; }
.card-head {
  break-after: avoid; page-break-after: avoid;
  margin: 0; display: flex; align-items: center; gap: 2.4mm; padding: 2.5mm 4.2mm;
  background: ${BAND}; border-bottom: 1px solid #ebe5d8;
  font-size: 8.4px; font-weight: 600; letter-spacing: .2em; text-transform: uppercase;
}
.card-head::before { content: ''; flex: 0 0 auto; width: 6px; height: 6px; border-radius: 50%; background: ${YELLOW}; }
.card-hint { margin-left: 1.2mm; font-size: 8.4px; font-weight: 400; letter-spacing: .02em; text-transform: none; color: ${MUTED}; }
.card-body { padding: 3.6mm 4.2mm 4mm; }
.card-sub { margin: -1mm 0 2.4mm; font-size: 8.8px; color: ${MUTED}; }

/* ── Label / value grid ── */
.info-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 3.4mm 6mm; }
.info-cell { min-width: 0; }
.info-cell.span-2 { grid-column: span 2; }
.info-cell.span-3 { grid-column: 1 / -1; }
.info-label { font-size: 7px; font-weight: 500; letter-spacing: .17em; text-transform: uppercase; color: ${MUTED}; }
.info-value { margin-top: 1.1mm; font-size: 11px; font-weight: 500; line-height: 1.32; overflow-wrap: anywhere; white-space: pre-wrap; }
.info-value.empty { color: #aaa496; font-style: italic; font-weight: 400; }

/* ── Odontogram ── */
.arch-label { display: flex; align-items: center; gap: 2mm; font-size: 8px; font-weight: 600; letter-spacing: .24em; text-transform: uppercase; }
.arch-label::before { content: ''; width: 3px; height: 11px; border-radius: 1px; background: ${YELLOW}; }
.odo-block + .odo-block { margin-top: 2.6mm; padding-top: 2.6mm; border-top: 1px dashed #ddd6c6; }
.odo-row { display: flex; align-items: flex-end; margin-top: 1.8mm; }
.odo-row.lower { align-items: flex-start; }
.odo-cell { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; align-items: center; gap: 1.4mm; }
.odo-mid { flex: 0 0 1px; align-self: stretch; margin: 7mm 0 1mm; background: #d9d2c0; }
.odo-row.lower .odo-mid { margin: 1mm 0 7mm; }
.odo-num { font-size: 11px; font-weight: 600; line-height: 1.55; }
.odo-chip { display: inline-flex; align-items: center; gap: 2px; border-radius: 999px; padding: 0 5px; font-size: 8.4px; font-weight: 600; line-height: 1.6; color: #ffffff; white-space: nowrap; }
.odo-glyph { position: relative; height: 40px; display: flex; align-items: flex-end; justify-content: center; }
.odo-row.lower .odo-glyph { align-items: flex-start; }
.odo-glyph svg { display: block; }
.odo-glyph.pic { height: auto; }
.odo-pic { position: relative; display: block; }
.odo-pic img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.odo-pic.mirrored { transform: scaleX(-1); }
.odo-legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 1.4mm 5mm; margin-top: 3.4mm; font-size: 8.6px; color: #55514a; }
.odo-legend-item { display: inline-flex; align-items: center; gap: 1.4mm; }
.odo-empty { margin-top: 3.4mm; text-align: center; font-size: 8.8px; font-style: italic; color: ${MUTED}; }
.odo-swatch { width: 8px; height: 8px; border-radius: 2px; display: inline-block; }

/* ── Tables (files, tooth notes, IPR by step) ── */
table.grid { width: 100%; border-collapse: collapse; }
table.grid thead { break-after: avoid; page-break-after: avoid; }
table.grid th {
  padding: 0 3mm 2mm 0; border-bottom: 1px solid ${LINE}; text-align: left;
  font-size: 7px; font-weight: 500; letter-spacing: .17em; text-transform: uppercase; color: ${MUTED};
}
table.grid td { padding: 2.2mm 3mm 2.2mm 0; border-bottom: 1px solid ${SOFT_LINE}; font-size: 9.4px; vertical-align: top; overflow-wrap: anywhere; }
table.grid tbody tr:last-child td { border-bottom: 0; }
table.grid tr { break-inside: avoid; page-break-inside: avoid; }
table.grid .strong { font-weight: 600; white-space: nowrap; }
table.grid .num { text-align: right; white-space: nowrap; padding-right: 0; }
table.notes { margin-top: 3.4mm; }
table.steps td.step { width: 17%; }
table.steps tfoot td { border-top: 1px solid ${LINE}; border-bottom: 0; padding-top: 2.8mm; font-size: 10px; font-weight: 700; }
table.steps tfoot td:first-child { font-size: 7.4px; letter-spacing: .17em; text-transform: uppercase; }
.step-pill { display: inline-block; padding: .7mm 2.2mm; border-radius: 4px; background: ${INK}; color: #ffffff; font-size: 8.4px; font-weight: 600; white-space: nowrap; }
.step-pill.legacy { background: #ffffff; color: ${INK}; border: 1px dashed ${INK}; }
.ipr-chip { display: inline-block; margin: 0 1.6mm 1.6mm 0; padding: .9mm 2.2mm; border: 1px solid #e1dbcd; border-radius: 4px; font-size: 8.8px; white-space: nowrap; }
.ipr-chip b { margin-right: 1mm; font-weight: 700; }
.ipr-chip .note { color: ${MUTED}; }
.ipr-none { color: #b3ad9f; }

/* ── Radiographies and planner tables ── */
.photo-grid { display: flex; flex-wrap: wrap; justify-content: center; gap: 3mm; }
.photo-cell { margin: 0; width: calc((100% - 3mm) / 2); padding: 2.4mm; border: 1px solid #ebe5d8; border-radius: 7px; break-inside: avoid; page-break-inside: avoid; }
.photo-label { margin-bottom: 1.6mm; text-align: center; font-size: 7.4px; font-weight: 600; letter-spacing: .14em; text-transform: uppercase; color: #55514a; }
.photo-cell img { width: 100%; height: 52mm; object-fit: contain; display: block; border-radius: 5px; background: ${BAND}; }
.photo-cell.wide { width: 100%; }
.photo-cell.wide img { height: 66mm; }
.photo-cell figcaption { margin-top: 1.2mm; text-align: center; font-size: 7.6px; color: ${MUTED}; }
.photo-skipped { margin-top: 2mm; font-size: 8px; color: ${MUTED}; }
.plan-img { width: 100%; height: auto; display: block; border: 1px solid #ebe5d8; border-radius: 6px; }

/* ── IPR chart (landscape) ── */
.ipr-arch { break-inside: avoid; page-break-inside: avoid; }
.ipr-arch + .ipr-arch { margin-top: 3mm; padding-top: 3mm; border-top: 1px dashed #ddd6c6; }
.ipr-arch-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.6mm; }
.ipr-arch-total { font-size: 9.6px; color: #55514a; }
.ipr-arch-total b { margin-left: 1.6mm; padding: .8mm 2.2mm; border-radius: 4px; background: #fdf0c2; color: ${INK}; font-weight: 700; }
.ipr-arch-none { font-size: 9px; font-style: italic; color: ${MUTED}; }
.ipr-svg { width: 100%; height: auto; display: block; }
.ipr-svg .ic-num { font-size: 15px; font-weight: 600; fill: ${INK}; text-anchor: middle; }
.ipr-svg .ic-mid { stroke: #d9d2c0; stroke-width: 1; }
.ipr-svg .ic-bar { fill: ${INK}; }
.ipr-svg .ic-dash { stroke: #dcd5c5; stroke-width: 1; stroke-dasharray: 4 4; }
.ipr-svg .ic-total-label { font-size: 10px; font-weight: 500; letter-spacing: .18em; fill: ${MUTED}; }
.ipr-svg .ic-pill { fill: ${YELLOW}; }
.ipr-svg .ic-pill-text { font-size: 13px; font-weight: 700; fill: ${INK}; text-anchor: middle; }
.ipr-svg .ic-step { fill: ${INK}; }
.ipr-svg .ic-step.legacy { fill: #ffffff; stroke: ${INK}; stroke-width: 1; stroke-dasharray: 3 2; }
.ipr-svg .ic-step-text { font-size: 10.5px; font-weight: 600; letter-spacing: .06em; fill: #ffffff; text-anchor: middle; }
.ipr-svg .ic-step-text.legacy { fill: ${INK}; }
.ipr-svg .ic-knock { fill: #ffffff; }
.ipr-svg .ic-val { font-size: 14px; font-weight: 600; fill: ${INK}; text-anchor: middle; }
.ipr-legend { break-before: avoid; page-break-before: avoid; display: flex; flex-wrap: wrap; justify-content: center; gap: 2mm 8mm; margin-top: 3mm; padding-top: 2.6mm; border-top: 1px dashed #ddd6c6; font-size: 9px; color: #3b3833; }
.ipr-key { display: inline-flex; align-items: center; gap: 2mm; }
.ipr-key-bar { width: 4px; height: 13px; border-radius: 2px; background: ${INK}; }
.ipr-key-step { padding: .5mm 2mm; border-radius: 4px; background: ${INK}; color: #ffffff; font-size: 8px; font-weight: 600; letter-spacing: .06em; }
.ipr-key-pill { padding: .5mm 2.4mm; border-radius: 999px; background: ${YELLOW}; font-size: 8.6px; font-weight: 700; }
`;
}

/**
 * Puppeteer's footer template (escaped text in, HTML out). The
 * `pageNumber` / `totalPages` spans are filled by Chromium per page.
 */
export function orderSheetFooter(
  left: string,
  generated: string,
  pageWord: string,
): string {
  return `<style>${sheetFontFace()}</style><div style="box-sizing:border-box;width:100%;padding:0 11mm;font-family:${FONT_STACK.replace(/"/g, "'")};font-size:7.4px;color:${MUTED};-webkit-print-color-adjust:exact;"><div style="display:flex;justify-content:space-between;gap:6mm;padding-top:2.4mm;border-top:1px solid ${LINE};"><span>${left}</span><span style="white-space:nowrap;">${generated} &nbsp;·&nbsp; ${pageWord} <span class="pageNumber"></span> / <span class="totalPages"></span></span></div></div>`;
}
