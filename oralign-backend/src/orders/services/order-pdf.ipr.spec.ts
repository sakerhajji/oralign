// puppeteer-core is ESM-only and nothing here launches a browser.
jest.mock('puppeteer-core', () => ({
  __esModule: true,
  default: { launch: jest.fn() },
}));

import type { TreatmentPlanIpr } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { OrderPdfService, type SheetLanguage } from './order-pdf.service';
import type { ToothPictures } from './order-sheet-teeth';

/**
 * The approved plan's IPR on the order sheet: the chart (a step line per
 * aligner step, one total per contact) on its landscape page, then the
 * « IPR by step » table with the arch totals (the owner's 12|11 example:
 * 0.3 mm at step 12 and 0.1 mm at step 19, total 0.4).
 */
describe('OrderPdfService — IPR by step on the order sheet', () => {
  const service = new OrderPdfService({} as unknown as PrismaService);
  const internals = service as unknown as {
    renderIprPages(
      plan: { iprEntries: TreatmentPlanIpr[] } | null,
      lang: SheetLanguage,
      teeth: ToothPictures | null,
    ): { chart: string; byStep: string };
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
  const pages = (
    entries: TreatmentPlanIpr[],
    lang: SheetLanguage,
    teeth: ToothPictures | null = null,
  ) => {
    const out = internals.renderIprPages({ iprEntries: entries }, lang, teeth);
    return {
      chart: out.chart.replace(/\s+/g, ' '),
      byStep: out.byStep.replace(/\s+/g, ' '),
    };
  };

  const EXAMPLE = [
    row(12, 11, '0.1', 19),
    row(12, 11, '0.3', 12),
    row(32, 33, '0.5', 5),
  ];

  it('draws the contact total, its steps and their amounts', () => {
    const { chart } = pages(EXAMPLE, 'fr');
    expect(chart).toContain('IPR &amp; étapes');
    expect(chart).toContain('class="ic-pill-text">0,4</text>');
    expect(chart).toContain('>ÉTAPE 12</text>');
    expect(chart).toContain('>ÉTAPE 19</text>');
    expect(chart).toContain('class="ic-val">0,3</text>');
    // One contact bar per contact with IPR (12|11 and 32|33).
    expect(chart.match(/class="ic-bar"/g)).toHaveLength(2);
  });

  it('lists the chair view by step with the arch totals (French)', () => {
    const { byStep } = pages(EXAMPLE, 'fr');
    expect(byStep).toContain('IPR par étape');
    const step5 = byStep.indexOf('Étape 5');
    const step12 = byStep.indexOf('Étape 12');
    const step19 = byStep.indexOf('Étape 19');
    expect(step5).toBeGreaterThan(-1);
    expect(step5).toBeLessThan(step12);
    expect(step12).toBeLessThan(step19);
    expect(byStep).toContain('<b>32|33</b>0,5&nbsp;mm');
    expect(byStep).toContain('<b>12|11</b>0,3&nbsp;mm');
    expect(byStep).toContain('<span class="step-pill">Étape 12</span>');
    expect(byStep).toMatch(/<td>Total<\/td> <td>0,4 mm<\/td> <td>0,5 mm<\/td>/);
  });

  it('speaks English on an English sheet', () => {
    const { chart, byStep } = pages(EXAMPLE, 'en');
    expect(byStep).toContain('IPR by step');
    expect(byStep).toContain('Step 12');
    expect(byStep).toContain('<b>12|11</b>0.3&nbsp;mm');
    expect(chart).toContain('class="ic-pill-text">0.4</text>');
  });

  it('keeps a legacy row: its own line on the chart, listed as « step not specified »', () => {
    const { chart, byStep } = pages([row(13, 12, '0.20', null, 'mid')], 'fr');
    expect(chart).toContain('ic-step legacy');
    expect(byStep).toContain('Étape non précisée');
    expect(byStep).toContain('<span class="step-pill legacy">');
    expect(byStep).toContain(
      '<b>13|12</b>0,2&nbsp;mm <span class="note">(mid)</span>',
    );
  });

  it('every step gets its line on the chart', () => {
    const steps = [3, 9, 15, 21, 27];
    const { chart, byStep } = pages(
      steps.map((step) => row(12, 11, '0.1', step)),
      'fr',
    );
    for (const step of steps) {
      expect(chart).toContain(`>ÉTAPE ${step}</text>`);
      expect(byStep).toContain(`Étape ${step}`);
    }
  });

  it("draws the app's teeth when the pictures are ready, mirrored on the left side", () => {
    const { chart } = pages(EXAMPLE, 'fr', (tooth) => ({
      src: `data:image/png;base64,T${tooth}`,
      aspect: 0.4,
      mirrored: tooth % 40 > 20 || (tooth > 20 && tooth < 29),
    }));
    expect(chart.match(/<image /g)).toHaveLength(32);
    expect(chart).toMatch(
      /href="data:image\/png;base64,T21"[^>]*transform="matrix\(-1 0 0 1/,
    );
    expect(chart).not.toMatch(
      /href="data:image\/png;base64,T11"[^>]*transform=/,
    );
    // Without pictures: the vector crowns, no image.
    expect(pages(EXAMPLE, 'fr').chart).not.toContain('<image ');
  });

  it('renders nothing without IPR', () => {
    expect(pages([], 'fr')).toEqual({ chart: '', byStep: '' });
    expect(internals.renderIprPages(null, 'fr', null)).toEqual({
      chart: '',
      byStep: '',
    });
  });
});
