/**
 * The "continue your draft" e-mail (orders/draft-reminders): a draft left
 * untouched for 3 days, then 7 days (the last reminder), FR / EN.
 *
 * Same practitioner-mail look as templates.account-activity.ts, whose
 * atoms it reuses (white card, letterhead logo, square black button,
 * inline styles only), plus the grey order / patient table of
 * templates.ts. Every dynamic value (name, patient, order code) is
 * HTML-escaped; the date is the Tunis calendar day. Wording rules:
 * "aligneurs transparents", never "invisible braces"; no medical content.
 */

import type { Lang } from '../common/i18n/lang';
import {
  button,
  escapeHtml,
  formatActivityDate,
  greeting,
  paragraph,
  shell,
} from './templates.account-activity';

const TEXT_COLOR = '#000000';
const MUTED_COLOR = '#555555';
const BORDER_COLOR = '#000000';
const SOFT_BORDER = '#cccccc';
const SUBTLE_BG = '#f5f5f5';

/** How a supplemental request kind reads in a sentence (initial = a case). */
export const DRAFT_KIND_LABELS: Record<string, { en: string; fr: string }> = {
  additional_aligners: {
    en: 'additional aligners',
    fr: 'aligneurs supplémentaires',
  },
  replacement: { en: 'replacement aligners', fr: 'aligneurs de remplacement' },
  transfer_template: { en: 'transfer template', fr: 'gouttière de transfert' },
  warranty: { en: 'warranty claim', fr: 'demande sous garantie' },
};

/** The kind label of a supplemental request; null for an initial case. */
export function draftKindLabel(orderType: string, lang: Lang): string | null {
  if (orderType === 'initial') return null;
  const label = DRAFT_KIND_LABELS[orderType];
  if (!label) return lang === 'fr' ? 'demande complémentaire' : 'request';
  return label[lang];
}

export interface DraftReminderEmailArgs {
  fullName: string;
  orderCode: string;
  patientName: string;
  /** initial, or the supplemental request kind. */
  orderType: string;
  /** The last reminder: say so, nothing follows. */
  isLast: boolean;
  /** The draft's last change (ISO 8601). */
  lastActivityAt: string;
  /** Absolute link that reopens the draft. */
  continueUrl: string;
}

export interface DraftReminderEmail {
  subject: string;
  html: string;
}

export function renderDraftReminderEmail(
  args: DraftReminderEmailArgs,
  lang: Lang,
): DraftReminderEmail {
  const since = formatActivityDate(args.lastActivityAt, lang);
  const kind = draftKindLabel(args.orderType, lang);
  const patient = `<strong>${escapeHtml(args.patientName)}</strong>`;
  const code = escapeHtml(args.orderCode);
  // The subject is plain text (the transport encodes it): no escaping.
  const t =
    lang === 'fr'
      ? {
          subject: args.isLast
            ? `Dernier rappel : votre brouillon ${args.orderCode} vous attend`
            : `Votre brouillon ${args.orderCode} vous attend`,
          preheader: kind
            ? 'Votre demande n’a pas encore été envoyée à l’équipe Oralign.'
            : 'Ce cas n’a pas encore été envoyé à l’équipe Oralign.',
          lead: kind
            ? `Le brouillon de votre demande « ${escapeHtml(kind)} » pour ${patient} (réf. ${code}) n’a pas été modifié depuis le ${since}. Elle n’a pas encore été envoyée : l’équipe Oralign ne peut pas la traiter tant qu’elle reste en brouillon.`
            : `Le brouillon du cas de ${patient} (réf. ${code}) n’a pas été modifié depuis le ${since}. Il n’a pas encore été envoyé : l’équipe Oralign ne peut pas commencer l’étude de ce traitement par aligneurs transparents tant qu’il reste en brouillon.`,
          resume:
            'Reprenez-le là où vous l’aviez laissé : ce que vous avez déjà saisi est enregistré.',
          cta: 'Reprendre le brouillon',
          labels: {
            order: 'Référence',
            patient: 'Patient',
            since: 'Dernière modification',
          },
          closing: args.isLast
            ? 'C’est le dernier rappel que nous vous envoyons pour ce brouillon. Vous ne souhaitez plus y donner suite ? Vous pouvez le supprimer depuis votre espace.'
            : 'Vous ne souhaitez plus y donner suite ? Supprimez le brouillon depuis votre espace : vous ne recevrez plus de rappel à son sujet.',
        }
      : {
          subject: args.isLast
            ? `Last reminder: your draft ${args.orderCode} is waiting`
            : `Your draft ${args.orderCode} is waiting`,
          preheader: kind
            ? 'Your request has not been sent to the Oralign team yet.'
            : 'This case has not been sent to the Oralign team yet.',
          lead: kind
            ? `Your draft "${escapeHtml(kind)}" request for ${patient} (ref. ${code}) has not been changed since ${since}. It has not been sent yet: the Oralign team cannot process it while it stays a draft.`
            : `Your draft case for ${patient} (ref. ${code}) has not been changed since ${since}. It has not been sent yet: the Oralign team cannot start on this transparent aligner treatment while it stays a draft.`,
          resume:
            'Pick up where you left off: what you already entered is saved.',
          cta: 'Continue the draft',
          labels: {
            order: 'Reference',
            patient: 'Patient',
            since: 'Last change',
          },
          closing: args.isLast
            ? 'This is the last reminder we send about this draft. No longer going ahead? You can delete it from your account.'
            : 'No longer going ahead? Delete the draft from your account and you will not get any more reminders about it.',
        };
  const body = `
    ${greeting(args.fullName, lang)}
    ${paragraph(t.lead)}
    ${detailsTable([
      { label: t.labels.order, value: args.orderCode },
      { label: t.labels.patient, value: args.patientName },
      { label: t.labels.since, value: since },
    ])}
    ${paragraph(t.resume)}
    ${button(args.continueUrl, t.cta)}
    ${smallPrint(t.closing)}
  `;
  return {
    subject: t.subject,
    html: shell({ title: t.subject, preheader: t.preheader, body, lang }),
  };
}

/** The grey label / value table of templates.ts (metaTable). Values escaped here. */
function detailsTable(rows: Array<{ label: string; value: string }>): string {
  const body = rows
    .map((row, index) => {
      const rule =
        index === rows.length - 1
          ? ''
          : `border-bottom:1px solid ${SOFT_BORDER};`;
      return `
      <tr>
        <td style="padding:10px 14px;${rule}font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${MUTED_COLOR};width:40%;">${escapeHtml(row.label)}</td>
        <td style="padding:10px 14px;${rule}font-size:14px;color:${TEXT_COLOR};">${escapeHtml(row.value)}</td>
      </tr>`;
    })
    .join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background:${SUBTLE_BG};border:1px solid ${BORDER_COLOR};">${body}
  </table>`;
}

/** The muted closing line under the button (trusted template copy). */
function smallPrint(text: string): string {
  return `<p style="margin:0;font-size:13px;line-height:1.6;color:${MUTED_COLOR};">${text}</p>`;
}
