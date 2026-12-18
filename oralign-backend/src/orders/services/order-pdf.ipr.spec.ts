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
    expect(out).toContain('class="ipr-total">0,4</text>');
    expect(out).toContain('class="ipr-badge">12</text>');
    expect(out).toContain('class="ipr-badge">19</text>');
    expect(out).toContain('class="ipr-mm">0,3</text>');
    // One contact bar per contact with IPR (12|11 and 32|33).
    expect(out.match(/class="ipr-bar"/g)).toHaveLength(2 + 1); // + legend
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
    expect(out).toContain('<b>32|33</b> 0,5&nbsp;mm');
    expect(out).toContain('<b>12|11</b> 0,3&nbsp;mm');
    expect(out).toContain('<span class="plan-ipr-badge">Étape 12</span>');
    expect(out).toMatch(/<td>Total<\/td> <td>0,4 mm<\/td> <td>0,5 mm<\/td>/);
  });

  it('speaks English on an English sheet', () => {
    const out = html(EXAMPLE, 'en');
    expect(out).toContain('IPR by step');
    expect(out).toContain('Step 12');
    expect(out).toContain('<b>12|11</b> 0.3&nbsp;mm');
    expect(out).toContain('class="ipr-total">0.4</text>');
  });

  it('keeps a legacy row: its note in a dashed badge, listed as « step not specified »', () => {
    const out = html([row(13, 12, '0.20', null, 'mid')], 'fr');
    expect(out).toContain('class="ipr-badge legacy">mid</text>');
    expect(out).toContain('Étape non précisée');
    expect(out).toContain('<span class="plan-ipr-badge legacy">');
    expect(out).toContain(
      '<b>13|12</b> 0,2&nbsp;mm <span class="plan-ipr-note">(mid)</span>',
    );
  });

  it('shows four step lines at most (then "+n"), the table lists them all', () => {
    const steps = [3, 9, 15, 21, 27];
    const out = html(
      steps.map((step) => row(12, 11, '0.1', step)),
      'fr',
    );
    expect(out).toContain('class="ipr-badge">3</text>');
    expect(out).toContain('class="ipr-badge">15</text>');
    expect(out).toContain('class="ipr-more">+2</text>');
    expect(out).not.toContain('class="ipr-badge">21</text>');
    expect(out).toContain('Étape 27');
  });

  it("draws the app's teeth when the pictures are ready, mirrored on the left side", () => {
    const withTeeth = (
      internals as unknown as {
        renderPlanIprOdontogram(
          entries: TreatmentPlanIpr[],
          lang: SheetLanguage,
          teeth: (
            tooth: number,
          ) => { src: string; aspect: number; mirrored: boolean } | null,
        ): string;
      }
    ).renderPlanIprOdontogram(EXAMPLE, 'fr', (tooth) => ({
      src: `data:image/png;base64,T${tooth}`,
      aspect: 0.4,
      mirrored: tooth % 40 > 20 || (tooth > 20 && tooth < 29),
    }));
    expect(withTeeth.match(/<image /g)).toHaveLength(32);
    expect(withTeeth).toContain('href="data:image/png;base64,T21"');
    expect(withTeeth).toMatch(
      /href="data:image\/png;base64,T21"[^>]*transform="matrix\(-1 0 0 1/,
    );
    expect(withTeeth).not.toMatch(
      /href="data:image\/png;base64,T11"[^>]*transform=/,
    );
    // Without pictures: the vector crowns, no image.
    expect(html(EXAMPLE, 'fr')).not.toContain('<image ');
  });

  it('renders nothing without IPR', () => {
    expect(html([], 'fr')).toBe('');
  });
});
