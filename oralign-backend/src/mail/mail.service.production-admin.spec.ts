import type { PrismaService } from '../prisma/prisma.service';
import { MailService } from './mail.service';
import {
  renderProductionActsDigestForAdminEmail,
  type ProductionActsDigestEmailArgs,
} from './templates';

const ARGS: ProductionActsDigestEmailArgs = {
  adminName: 'Sami Admin',
  orderCode: 'ORD-2026-0042',
  patientName: 'Foulen Ben Foulen',
  acts: [
    {
      label: '28/11/2026 14:30',
      value: 'Modèles imprimés · sup. + inf. · étapes 1–10 · Amira',
    },
    {
      label: '28/11/2026 14:36',
      value: 'Aligneurs thermoformés · sup. · étapes 1–10 · Amira',
    },
  ],
  caseSheetUrl: 'https://app.example/dashboard/production/o-1',
};

const ONE: ProductionActsDigestEmailArgs = { ...ARGS, acts: [ARGS.acts[0]] };

function makeService(transporter: { sendMail: jest.Mock } | null) {
  const service = new MailService({} as unknown as PrismaService);
  // The test env has no SMTP: install (or remove) the transport by hand.
  (service as unknown as { transporter: unknown }).transporter = transporter;
  return service;
}

const text = (html: string) => html.replace(/\s+/g, ' ');

describe('renderProductionActsDigestForAdminEmail', () => {
  it.each([
    ['fr', ONE, 'Production — ORD-2026-0042 : 1 acte déclaré'],
    ['fr', ARGS, 'Production — ORD-2026-0042 : 2 actes déclarés'],
    ['en', ONE, 'Production — ORD-2026-0042: 1 act declared'],
    ['en', ARGS, 'Production — ORD-2026-0042: 2 acts declared'],
  ] as const)('%s subject, singular and plural', (lang, args, subject) => {
    expect(renderProductionActsDigestForAdminEmail(args, lang).subject).toBe(
      subject,
    );
  });

  it('French: greeting, lead, the case, every act line and the case sheet button', () => {
    const { html } = renderProductionActsDigestForAdminEmail(ARGS, 'fr');
    const body = text(html);
    expect(body).toContain('Bonjour Sami Admin,');
    expect(body).toContain(
      'Le laboratoire a déclaré les actes suivants sur la commande <strong>ORD-2026-0042</strong>.',
    );
    expect(body).toContain("Les actes annulés depuis n'y figurent pas.");
    expect(body).toContain('Activité du laboratoire');
    expect(body).toContain(
      '2 actes déclarés sur ORD-2026-0042 (patient Foulen Ben Foulen).',
    );
    for (const label of ['Commande', 'Patient', 'Actes déclarés']) {
      expect(body).toContain(label);
    }
    for (const act of ARGS.acts) {
      expect(body).toContain(act.label);
      expect(body).toContain(act.value);
    }
    expect(body).toContain('Foulen Ben Foulen');
    expect(html).toContain(
      'href="https://app.example/dashboard/production/o-1"',
    );
    expect(body).toContain('Ouvrir la fiche de production');
  });

  it("singular lead in both languages (« l'acte suivant » / the following act)", () => {
    expect(
      text(renderProductionActsDigestForAdminEmail(ONE, 'fr').html),
    ).toContain("Le laboratoire a déclaré l'acte suivant sur la commande");
    expect(
      text(renderProductionActsDigestForAdminEmail(ONE, 'en').html),
    ).toContain('The lab declared the following act on order');
  });

  it('English labels', () => {
    const body = text(renderProductionActsDigestForAdminEmail(ARGS, 'en').html);
    expect(body).toContain('Hi Sami Admin,');
    expect(body).toContain(
      'The lab declared the following acts on order <strong>ORD-2026-0042</strong>. Acts cancelled since are not listed.',
    );
    for (const label of [
      'Lab activity',
      'Order',
      'Declared acts',
      'Open the production sheet',
      '2 acts declared on ORD-2026-0042 (patient Foulen Ben Foulen).',
    ]) {
      expect(body).toContain(label);
    }
  });

  it('escapes every name and value, preheader included', () => {
    const evil = '<script>x</script>';
    const { html } = renderProductionActsDigestForAdminEmail(
      {
        ...ARGS,
        adminName: evil,
        patientName: evil,
        orderCode: `ORD<b>`,
        acts: [{ label: '28/11/2026 14:30', value: `Aligneurs · ${evil}` }],
      },
      'fr',
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('ORD<b>');
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;');
    expect(html).toContain('ORD&lt;b&gt;');
  });
});

describe('MailService.sendProductionActsDigestToAdmin', () => {
  it('true once SMTP accepted, to the admin, with the subject in their language', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'm-1' });
    const service = makeService({ sendMail });
    await expect(
      service.sendProductionActsDigestToAdmin({
        ...ARGS,
        to: 'sami@oralign.tn',
        lang: 'en',
      }),
    ).resolves.toBe(true);
    const mail = (sendMail.mock.calls as unknown[][])[0][0] as {
      to: string;
      subject: string;
      html: string;
    };
    expect(mail.to).toBe('sami@oralign.tn');
    expect(mail.subject).toBe('Production — ORD-2026-0042: 2 acts declared');
    expect(mail.html).toContain('Open the production sheet');
  });

  it('false when SMTP is not configured (nothing was sent)', async () => {
    const service = makeService(null);
    await expect(
      service.sendProductionActsDigestToAdmin({
        ...ARGS,
        to: 'sami@oralign.tn',
        lang: 'fr',
      }),
    ).resolves.toBe(false);
  });

  it('rethrows a real SMTP failure', async () => {
    const service = makeService({
      sendMail: jest.fn().mockRejectedValue(new Error('550 refused')),
    });
    await expect(
      service.sendProductionActsDigestToAdmin({
        ...ARGS,
        to: 'sami@oralign.tn',
        lang: 'fr',
      }),
    ).rejects.toThrow('550 refused');
  });
});
