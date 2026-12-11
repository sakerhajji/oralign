// puppeteer-core is ESM-only and nothing here launches a browser.
jest.mock('puppeteer-core', () => ({
  __esModule: true,
  default: { launch: jest.fn() },
}));

import type { TreatmentPlanIpr } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { OrderPdfService, type SheetLanguage } from './order-pdf.service';

/**
 * The approved plan's IPR on the order sheet: one total per contact on
 * the figure, the aligner steps as discs, and the « IPR by step » table
 * with the arch totals (the owner's 12|11 example: 0.3 mm at step 12 and
 * 0.1 mm at step 19, total 0.4).
 */
describe('OrderPdfService — IPR by step on the order sheet', () => {
  const service = new OrderPdfService({} as unknown as PrismaService);
  const internals = service as unknown as {
    renderPlanIprOdontogram(
      entries: TreatmentPlanIpr[],
      lang: SheetLanguage,
    ): string;
  };
  let id = 0;
  const row = (
    fromTooth: number,
    toTooth: number,
    value: string,
    step: number | null,
    note: string | null = null,
  ): TreatmentPlanIpr => ({
    id: `r${(id += 1)}`,
    treatmentPlanId: 'plan-1',
    fromTooth,
    toTooth,
    value,
    step,
    note,
    createdById: null,
    createdAt: new Date('2026-12-11T09:00:00Z'),
    updatedAt: new Date('2026-12-11T09:00:00Z'),
  });
  const html = (entries: TreatmentPlanIpr[], lang: SheetLanguage) =>
    internals.renderPlanIprOdontogram(entries, lang).replace(/\s+/g, ' ');

  const EXAMPLE = [
    row(12, 11, '0.1', 19),
    row(12, 11, '0.3', 12),
    row(32, 33, '0.5', 5),
  ];

  it('draws the contact total and its steps', () => {
    const out = html(EXAMPLE, 'fr');
    expect(out).toContain('class="ipr-value">0,4</text>');
    expect(out).toContain('class="ipr-step">12</text>');
    expect(out).toContain('class="ipr-step">19</text>');
  });

  it('lists the chair view by step with the arch totals (French)', () => {
    const out = html(EXAMPLE, 'fr');
    expect(out).toContain('IPR par étape');
    const step5 = out.indexOf('Étape 5');
    const step12 = out.indexOf('Étape 12');
    const step19 = out.indexOf('Étape 19');
    expect(step5).toBeGreaterThan(-1);
    expect(step5).toBeLessThan(step12);
    expect(step12).toBeLessThan(step19);
    expect(out).toContain('<b>32|33</b> 0,5 mm');
    expect(out).toContain('<b>12|11</b> 0,3 mm');
    expect(out).toMatch(/<td>Total<\/td> <td>0,4 mm<\/td> <td>0,5 mm<\/td>/);
  });

  it('speaks English on an English sheet', () => {
    const out = html(EXAMPLE, 'en');
    expect(out).toContain('IPR by step');
    expect(out).toContain('Step 12');
    expect(out).toContain('<b>12|11</b> 0.3 mm');
    expect(out).toContain('class="ipr-value">0.4</text>');
  });

  it('keeps a legacy row: its note in the disc, listed as « step not specified »', () => {
    const out = html([row(13, 12, '0.20', null, 'S5')], 'fr');
    expect(out).toContain('class="ipr-step">S5</text>');
    expect(out).toContain('Étape non précisée');
    expect(out).toContain(
      '<b>13|12</b> 0,2 mm <span class="plan-ipr-note">(S5)</span>',
    );
  });

  it('shows two discs at most (the second reads "+n")', () => {
    const out = html(
      [row(12, 11, '0.1', 3), row(12, 11, '0.1', 9), row(12, 11, '0.1', 15)],
      'fr',
    );
    expect(out).toContain('class="ipr-step">3</text>');
    expect(out).toContain('class="ipr-step">+2</text>');
    expect(out).not.toContain('class="ipr-step">9</text>');
  });

  it('renders nothing without IPR', () => {
    expect(html([], 'fr')).toBe('');
  });
});
