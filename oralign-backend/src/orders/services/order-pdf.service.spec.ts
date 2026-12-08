// puppeteer-core is ESM-only and nothing here launches a browser.
jest.mock('puppeteer-core', () => ({
  __esModule: true,
  default: { launch: jest.fn() },
}));

import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderResponseDto } from '../dto/order.dto';
import { OrderPdfService, type SheetLanguage } from './order-pdf.service';

/**
 * The order sheet's CBCT line (D14): the supplement is HT on a charge
 * still to pay and TTC on a legacy settlement, said in the sheet's own
 * language: « (HT) » / « (TTC) » in French, « (excl. TVA) » /
 * « (incl. TVA) » in English, as the English devis and invoices.
 */
describe('OrderPdfService — the CBCT supplement basis, per language', () => {
  const service = new OrderPdfService({} as unknown as PrismaService);
  const internals = service as unknown as {
    renderHtml(
      dto: OrderResponseDto,
      branding: { logo: string | null; brandName: string },
      approvedPlan: null,
      photoFiles: [],
      scanPreviews: [],
      lang: SheetLanguage,
    ): string;
  };

  function dto(over: Partial<OrderResponseDto> = {}): OrderResponseDto {
    return {
      id: 'o-1',
      orderCode: 'ORD-1',
      status: 'submitted',
      createdAt: new Date('2026-12-01T10:00:00.000Z'),
      submittedAt: null,
      patient: { fullName: 'Sami' },
      doctor: { fullName: 'Dr Amel' },
      toothInstructions: [],
      files: [],
      materials: [],
      wantsManufacturing: false,
      useCbctWithScans: true,
      cbctFeeAmount: 50,
      cbctFeeCurrency: 'TND',
      cbctBasis: 'ht',
      welcomeGift: null,
      ...over,
    } as unknown as OrderResponseDto;
  }

  const html = (lang: SheetLanguage, over: Partial<OrderResponseDto> = {}) =>
    internals
      .renderHtml(
        dto(over),
        { logo: null, brandName: 'ORALIGN' },
        null,
        [],
        [],
        lang,
      )
      .replace(/\s+/g, ' ');

  it('English: « excl. TVA » on a charge still to pay, never the French « HT »', () => {
    const out = html('en');
    expect(out).toContain('Yes — supplement 50 TND (excl. TVA)');
    expect(out).not.toContain('(HT)');
  });

  it('English: « incl. TVA » on a legacy settlement (TTC)', () => {
    const out = html('en', { cbctBasis: 'ttc' });
    expect(out).toContain('Yes — supplement 50 TND (incl. TVA)');
    expect(out).not.toContain('(TTC)');
  });

  it('French keeps « (HT) » / « (TTC) »', () => {
    expect(html('fr')).toContain('Oui — supplément 50 TND (HT)');
    expect(html('fr', { cbctBasis: 'ttc' })).toContain(
      'Oui — supplément 50 TND (TTC)',
    );
  });

  it('no basis known: no suffix at all', () => {
    const out = html('en', { cbctBasis: undefined });
    expect(out).toContain('Yes — supplement 50 TND');
    expect(out).not.toContain('TVA)');
  });
});
