import {
  draftKindLabel,
  renderDraftReminderEmail,
  type DraftReminderEmailArgs,
} from './templates.draft-reminder';

const args = (
  over: Partial<DraftReminderEmailArgs> = {},
): DraftReminderEmailArgs => ({
  fullName: 'Dr <Amel> & Co',
  orderCode: 'ORD-001',
  patientName: 'Sami <b>B</b>',
  orderType: 'initial',
  isLast: false,
  // 23:30 UTC on Nov 30 is already Dec 1 in Tunis.
  lastActivityAt: '2026-11-30T23:30:00.000Z',
  continueUrl: 'https://app.oralign.test/dashboard/orders/o-1/edit',
  ...over,
});

describe('draft reminder e-mail', () => {
  it('FR: subject, the case, the Tunis day of the last change and the link', () => {
    const fr = renderDraftReminderEmail(args(), 'fr');
    expect(fr.subject).toBe('Votre brouillon ORD-001 vous attend');
    expect(fr.html).toContain('<html lang="fr"');
    expect(fr.html).toContain('n’a pas été modifié depuis le 1 décembre 2026');
    expect(fr.html).toContain('aligneurs transparents');
    expect(fr.html).toContain('Reprendre le brouillon');
    expect(fr.html).toContain(
      'href="https://app.oralign.test/dashboard/orders/o-1/edit"',
    );
    expect(fr.html).toContain('Dernière modification');
    expect(fr.html).toContain('vous ne recevrez plus de rappel');
    expect(fr.html).not.toContain('dernier rappel');
  });

  it('EN: same content; never "invisible braces"', () => {
    const en = renderDraftReminderEmail(args(), 'en');
    expect(en.subject).toBe('Your draft ORD-001 is waiting');
    expect(en.html).toContain('<html lang="en"');
    expect(en.html).toContain('has not been changed since 1 December 2026');
    expect(en.html).toContain('transparent aligner');
    expect(en.html).toContain('Continue the draft');
    expect(en.html.toLowerCase()).not.toContain('invisible');
  });

  it('the last reminder says so, FR and EN', () => {
    const fr = renderDraftReminderEmail(args({ isLast: true }), 'fr');
    expect(fr.subject).toBe(
      'Dernier rappel : votre brouillon ORD-001 vous attend',
    );
    expect(fr.html).toContain('C’est le dernier rappel');
    const en = renderDraftReminderEmail(args({ isLast: true }), 'en');
    expect(en.subject).toBe('Last reminder: your draft ORD-001 is waiting');
    expect(en.html).toContain('This is the last reminder');
  });

  it('escapes every dynamic value', () => {
    const fr = renderDraftReminderEmail(
      args({ orderCode: 'ORD<1>', continueUrl: 'https://x.test/?a=1&b="2"' }),
      'fr',
    );
    expect(fr.html).toContain('Dr &lt;Amel&gt; &amp; Co');
    expect(fr.html).toContain('Sami &lt;b&gt;B&lt;/b&gt;');
    expect(fr.html).not.toContain('<b>B</b>');
    expect(fr.html).toContain('ORD&lt;1&gt;');
    expect(fr.html).toContain('href="https://x.test/?a=1&amp;b=&quot;2&quot;"');
  });

  it('a supplemental request is named by its kind', () => {
    const fr = renderDraftReminderEmail(
      args({ orderType: 'additional_aligners', orderCode: 'ORD-001-A01' }),
      'fr',
    );
    expect(fr.html).toContain(
      'Le brouillon de votre demande « aligneurs supplémentaires »',
    );
    const en = renderDraftReminderEmail(
      args({ orderType: 'warranty', orderCode: 'ORD-001-W01' }),
      'en',
    );
    expect(en.html).toContain('Your draft "warranty claim" request');
  });

  it('kind labels: null for a case, a generic word for an unknown kind', () => {
    expect(draftKindLabel('initial', 'fr')).toBeNull();
    expect(draftKindLabel('transfer_template', 'en')).toBe('transfer template');
    expect(draftKindLabel('mystery', 'fr')).toBe('demande complémentaire');
    expect(draftKindLabel('mystery', 'en')).toBe('request');
  });
});
