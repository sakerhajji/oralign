import type { LangText } from '../../common/i18n/lang';
import { formatActivityDate } from '../../mail/templates.account-activity';
import { draftKindLabel } from '../../mail/templates.draft-reminder';

/**
 * In-app copy of a draft reminder (the doctor's bell row), FR / EN. The
 * row is stored already translated in the doctor's language by
 * NotificationsService; its link is the dashboard path that reopens the
 * draft (draftContinuePath), never an absolute URL.
 */

export interface DraftReminderNoticeCopy {
  title: LangText;
  message: LangText;
}

export function draftReminderNotice(input: {
  orderCode: string;
  orderType: string;
  patientName: string;
  lastActivityAt: string;
  isLast: boolean;
}): DraftReminderNoticeCopy {
  const fr = formatActivityDate(input.lastActivityAt, 'fr');
  const en = formatActivityDate(input.lastActivityAt, 'en');
  const kindFr = draftKindLabel(input.orderType, 'fr');
  const kindEn = draftKindLabel(input.orderType, 'en');
  const subjectFr = kindFr
    ? `Votre demande « ${kindFr} » pour ${input.patientName} (${input.orderCode})`
    : `Le cas de ${input.patientName} (${input.orderCode})`;
  const subjectEn = kindEn
    ? `Your "${kindEn}" request for ${input.patientName} (${input.orderCode})`
    : `Your case for ${input.patientName} (${input.orderCode})`;
  // « demande » is feminine, « cas » masculine.
  const pickUpFr = kindFr ? 'Reprenez-la' : 'Reprenez-le';
  return {
    title: input.isLast
      ? {
          en: 'Last reminder: your draft is waiting',
          fr: 'Dernier rappel : votre brouillon vous attend',
        }
      : { en: 'Your draft is waiting', fr: 'Votre brouillon vous attend' },
    message: {
      en: `${subjectEn} is still a draft, unchanged since ${en}. Pick it up to send it to the Oralign team.${input.isLast ? ' This is the last reminder.' : ''}`,
      fr: `${subjectFr} est toujours en brouillon, sans modification depuis le ${fr}. ${pickUpFr} pour l’envoyer à l’équipe Oralign.${input.isLast ? ' C’est le dernier rappel.' : ''}`,
    },
  };
}

/**
 * The identity of a reminder in the doctor's inbox (Notification.metadata
 * .reminderKey): a redelivered event finds it and sends nothing again.
 */
export function draftReminderKey(orderId: string, reminderNumber: number) {
  return `draft:${orderId}:${reminderNumber}`;
}
