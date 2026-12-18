// puppeteer-core is ESM-only and nothing here launches a browser.
jest.mock('puppeteer-core', () => ({
  __esModule: true,
  default: { launch: jest.fn() },
}));

import { env } from '../../common/config/env';
import type { PrismaService } from '../../prisma/prisma.service';
import type { OrderResponseDto } from '../dto/order.dto';
import { orderSheetLink, qrSvg } from './order-sheet-qr';
import {
  OrderPdfService,
  plannerDisplayName,
  type SheetLanguage,
} from './order-pdf.service';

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
      radiographyFiles: [],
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

/**
 * The sheet's frame (owner's reference design, 2026-12-18): the QR code of
 * the order on page 1, the running head of the next pages, the planner.
 */
describe('OrderPdfService — QR code, running head, planner', () => {
  const service = new OrderPdfService({} as unknown as PrismaService);
  const internals = service as unknown as {
    renderHtml(
      dto: OrderResponseDto,
      branding: { logo: string | null; brandName: string; kicker?: string },
      approvedPlan: unknown,
      radiographyFiles: [],
      lang: SheetLanguage,
    ): string;
  };
  const dto = {
    id: '0d578c49-84d1-4200-9cfa-79d67af572f6',
    orderCode: 'Ameni_ben_chaabane_20261210',
    status: 'treatment_approved',
    createdAt: new Date('2026-12-10T10:00:00.000Z'),
    submittedAt: null,
    patient: { fullName: 'Ameni Ben Chaabane' },
    doctor: { fullName: 'Dr. Nour Ben Youssef' },
    toothInstructions: [],
    files: [],
    materials: [],
    wantsManufacturing: false,
  } as unknown as OrderResponseDto;
  const plan = (createdByName: string | null) => ({
    name: 'Treatment Plan 1',
    version: 1,
    approvedAt: new Date('2026-12-13T10:00:00.000Z'),
    createdByName,
    totalUpperAligners: 26,
    totalLowerAligners: 28,
    movementTableImagePath: null,
    dentalTreatmentTableImagePath: null,
    iprEntries: [],
  });
  const html = (approvedPlan: unknown = null, lang: SheetLanguage = 'fr') =>
    internals
      .renderHtml(
        dto,
        { logo: null, brandName: 'ORALIGN', kicker: 'ORALIGN®' },
        approvedPlan,
        [],
        lang,
      )
      .replace(/\s+/g, ' ');

  it('page 1 carries the QR code of the order in the app', () => {
    const out = html();
    expect(out).toContain(
      qrSvg(orderSheetLink(env.frontendUrl, dto.id), 'Scanner pour ouvrir'),
    );
    expect(out).toContain('<div class="mast-qr-cap">Scanner pour ouvrir</div>');
    expect(html(null, 'en')).toContain(
      '<div class="mast-qr-cap">Scan to open</div>',
    );
  });

  it('the next pages repeat the title, the patient and the order code', () => {
    expect(html()).toContain(
      '<b>FICHE DE COMMANDE</b>Ameni Ben Chaabane · Ameni_ben_chaabane_20261210',
    );
  });

  it('« Conçu par »: the planner with « Dr », else the team', () => {
    expect(html(plan('amine ben ayed'))).toContain(
      'Conçu par</div> <div class="info-value">Dr Amine Ben Ayed',
    );
    expect(html(plan(null))).toContain(
      'Conçu par</div> <div class="info-value">L’équipe ORALIGN',
    );
  });

  it('no IPR: no landscape page', () => {
    expect(html(plan(null))).not.toContain('class="sheet-landscape"');
  });

  it('IPR: the chart on a landscape page, then the list by step', () => {
    const out = html({
      ...plan(null),
      iprEntries: [
        { fromTooth: 13, toTooth: 14, value: '0.4', step: 4, note: null },
      ],
    });
    const wide = out.indexOf('<div class="sheet-landscape">');
    expect(wide).toBeGreaterThan(-1);
    expect(out.indexOf('IPR &amp; étapes', wide)).toBeGreaterThan(wide);
    expect(out.indexOf('IPR par étape')).toBeGreaterThan(wide);
  });
});

/** The planner's name under « Conçu par » (owner's rule, 2026-12-18). */
describe('plannerDisplayName', () => {
  it('adds « Dr » and capitals to a name typed in lower case', () => {
    expect(plannerDisplayName('amine ben ayed')).toBe('Dr Amine Ben Ayed');
    expect(plannerDisplayName('  sami   el-amri ')).toBe('Dr Sami El-Amri');
  });

  it('keeps the capitals already typed', () => {
    expect(plannerDisplayName('Amine BEN AYED')).toBe('Dr Amine BEN AYED');
  });

  it('never doubles a title already there', () => {
    expect(plannerDisplayName('Dr. Amine')).toBe('Dr. Amine');
    expect(plannerDisplayName('dr amine')).toBe('dr amine');
    expect(plannerDisplayName('Dr.Amine')).toBe('Dr.Amine');
  });

  it('a first name starting with « Dr » is not a title', () => {
    expect(plannerDisplayName('driss amri')).toBe('Dr Driss Amri');
  });
});

/**
 * What renderOrderSheet puts on the sheet (2026-12-18): no patient photos
 * and no 3D scans (the radiographies stay), and the pack of the approved
 * quote. The browser is never started: the HTML is caught before it.
 */
describe('OrderPdfService.renderOrderSheet — media and chosen pack', () => {
  const photo = (originalName: string, category: string) => ({
    category,
    relativePath: `orders/o-1/${originalName}`,
    mimeType: 'image/jpeg',
    originalName,
    orderIndex: 0,
    variants: null,
    createdAt: new Date('2026-12-08T10:00:00.000Z'),
  });

  function setup(quote: unknown, settings: unknown = null) {
    const prisma = {
      companyBillingSettings: {
        findFirst: jest.fn().mockResolvedValue(settings),
      },
      quotation: { findFirst: jest.fn().mockResolvedValue(quote) },
      treatmentPlan: { findFirst: jest.fn().mockResolvedValue(null) },
      orderFile: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            photo('smile__WhatsApp Image 2026-12-03.jpeg', 'front_photo'),
            photo('upper-occlusal__IMG_1.jpeg', 'upper_photo'),
            photo('panoramic__pano.jpeg', 'orthopantomography'),
          ]),
      },
    };
    const service = new OrderPdfService(prisma as unknown as PrismaService);
    const internals = service as unknown as {
      prepareToothPictures: () => Promise<null>;
      renderHtmlToBuffer: (html: string, footer?: string) => Promise<Buffer>;
    };
    let html = '';
    let footer = '';
    internals.prepareToothPictures = () => Promise.resolve(null);
    internals.renderHtmlToBuffer = (h: string, f?: string) => {
      html = h.replace(/\s+/g, ' ');
      footer = f ?? '';
      return Promise.resolve(Buffer.from(''));
    };
    const dto = {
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
    } as unknown as OrderResponseDto;
    return {
      prisma,
      render: async (lang: SheetLanguage = 'fr') => {
        await service.renderOrderSheet(dto, lang);
        return html;
      },
      footer: () => footer,
    };
  }

  it('the company line over the title and in the footer, with the page numbers', async () => {
    const sheet = setup(null, {
      companyName: 'Aura Aligners SARL',
      tradeName: 'Aura Aligners',
      websiteDomain: 'oralign.com.tn',
      companyPhone: '+216 29 807 809',
    });
    expect(await sheet.render()).toContain(
      '<div class="mast-kicker">Aura Aligners · ORALIGN®</div>',
    );
    const footer = sheet.footer();
    expect(footer).toContain(
      'ORALIGN® — Aura Aligners · oralign.com.tn · +216 29 807 809',
    );
    expect(footer).toContain('Fiche générée le');
    expect(footer).toContain(
      'Page <span class="pageNumber"></span> / <span class="totalPages"></span>',
    );
  });

  it('no company in the settings: the product name alone', async () => {
    const sheet = setup(null);
    expect(await sheet.render()).toContain(
      '<div class="mast-kicker">ORALIGN®</div>',
    );
    expect(sheet.footer()).toContain('<span>ORALIGN®</span>');
  });

  it('leaves out the patient photos and the 3D scans, keeps the radiography', async () => {
    const out = await setup(null).render();
    expect(out).not.toContain('Photos du patient');
    expect(out).not.toContain('Scans 3D');
    expect(out).not.toContain('Photo du sourire');
    expect(out).not.toContain('Vue occlusale supérieure');
    expect(out).toContain('Radiographies');
    expect(out).toContain('Radiographie panoramique');
  });

  it('prints the pack of the approved quote with its arches', async () => {
    const { prisma, render } = setup({
      packName: 'Pack Confort',
      archType: 'two_arches',
      pack: {
        name: 'Pack Confort',
        nameI18n: { fr: 'Pack Confort', en: 'Comfort pack' },
      },
    });
    expect(await render('fr')).toContain(
      'Pack choisi</div> <div class="info-value">Pack Confort · Deux arcades',
    );
    expect(await render('en')).toContain(
      'Chosen pack</div> <div class="info-value">Comfort pack · Two arches',
    );
    const [query] = prisma.quotation.findFirst.mock.calls[0] as [
      { where: Record<string, unknown> },
    ];
    expect(query.where).toMatchObject({ status: 'approved', deletedAt: null });
  });

  it('no approved pack: no pack row', async () => {
    const out = await setup(null).render();
    expect(out).not.toContain('Pack choisi');
  });
});
