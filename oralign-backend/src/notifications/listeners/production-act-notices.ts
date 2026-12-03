import type { Prisma } from '@prisma/client';
import type { LangText } from '../../common/i18n/lang';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  ACT_LABEL,
  archesLabel,
  stepsLabel,
  technicianLabel,
  tunisClock,
} from '../../production/notifications/admin-act.words';
import type { ProductionActEvent } from '../events/notification-events';

/**
 * The copy and the one read behind the ADMINS' bell rows about a
 * technician's production acts (production.actDeclared / actCancelled):
 * kept out of the listener so each rule is unit-tested on its own, like
 * transfer-notices.ts. The act itself is worded by admin-act.words.ts,
 * which the admins' grouped e-mail (ProductionAdminDigest) shares.
 * Admins only: technicians and practitioners never receive these rows.
 * Never the note nor the cancel reason (the case sheet journal has them).
 */

/** The case a bell row names. */
export interface ActOrder {
  orderCode: string;
  /** Trimmed; null when blank. */
  patientName: string | null;
}

interface ActNotice {
  title: LangText;
  message: LangText;
  metadata: Prisma.InputJsonValue;
}

/**
 * The order code and the patient, in ONE call (DentalOrder + Patient, two
 * statements); null when the order is gone.
 */
export async function loadActOrder(
  prisma: Pick<PrismaService, 'dentalOrder'>,
  orderId: string,
): Promise<ActOrder | null> {
  const row = await prisma.dentalOrder.findUnique({
    where: { id: orderId },
    select: { orderCode: true, patient: { select: { fullName: true } } },
  });
  if (!row) return null;
  return {
    orderCode: row.orderCode,
    patientName: row.patient.fullName.trim() || null,
  };
}

/** The admin case sheet of the lab production screens. */
export function productionCaseLink(orderId: string): string {
  return `/dashboard/production/${orderId}`;
}

/** ' · patient X' (both languages say "patient"), or nothing without a name. */
function patientTail(order: ActOrder): string {
  return order.patientName ? ` · patient ${order.patientName}` : '';
}

/** What both rows carry in metadata (informational: the FE never depends on it). */
function actMetadata(
  payload: ProductionActEvent,
  order: ActOrder,
): Record<string, Prisma.InputJsonValue | null> {
  return {
    orderId: payload.orderId,
    orderCode: order.orderCode,
    patientName: order.patientName,
    declarationId: payload.declarationId,
    eventIds: [...payload.eventIds],
    act: payload.act,
    arches: [...payload.arches],
    stepFrom: payload.stepFrom,
    stepTo: payload.stepTo,
    performedAt: payload.performedAt,
    technicianId: payload.technicianId,
    technicianName: payload.technicianName,
  };
}

/**
 * « Aligneurs thermoformés — ORD-2026-0042 » /
 * « Déclaré par Amira : étapes 1–10 (sup. + inf.), le 28/11/2026 à 14:30 · patient Foulen ».
 */
export function actDeclaredNotice(
  payload: ProductionActEvent,
  order: ActOrder,
): ActNotice {
  const { day, time } = tunisClock(new Date(payload.performedAt));
  const tail = patientTail(order);
  const act = ACT_LABEL[payload.act];
  return {
    title: {
      en: `${act.en} — ${order.orderCode}`,
      fr: `${act.fr} — ${order.orderCode}`,
    },
    message: {
      en:
        `Declared by ${technicianLabel(payload.technicianName, 'en')}: ` +
        `${stepsLabel(payload.stepFrom, payload.stepTo, 'en')} (${archesLabel(payload.arches, 'en')}), ` +
        `on ${day} at ${time}${tail}`,
      fr:
        `Déclaré par ${technicianLabel(payload.technicianName, 'fr')} : ` +
        `${stepsLabel(payload.stepFrom, payload.stepTo, 'fr')} (${archesLabel(payload.arches, 'fr')}), ` +
        `le ${day} à ${time}${tail}`,
    },
    metadata: actMetadata(payload, order),
  };
}

/**
 * « Acte annulé — ORD-2026-0042 » /
 * « Amira a annulé : Aligneurs découpés — étape 5 (inf.) · patient Foulen ».
 * The arches are the rows THIS cancel request cancelled.
 */
export function actCancelledNotice(
  payload: ProductionActEvent,
  order: ActOrder,
): ActNotice {
  const tail = patientTail(order);
  const act = ACT_LABEL[payload.act];
  return {
    title: {
      en: `Act cancelled — ${order.orderCode}`,
      fr: `Acte annulé — ${order.orderCode}`,
    },
    message: {
      en:
        `${technicianLabel(payload.technicianName, 'en')} cancelled: ${act.en} — ` +
        `${stepsLabel(payload.stepFrom, payload.stepTo, 'en')} (${archesLabel(payload.arches, 'en')})${tail}`,
      fr:
        `${technicianLabel(payload.technicianName, 'fr')} a annulé : ${act.fr} — ` +
        `${stepsLabel(payload.stepFrom, payload.stepTo, 'fr')} (${archesLabel(payload.arches, 'fr')})${tail}`,
    },
    metadata: {
      ...actMetadata(payload, order),
      cancelledAt: payload.cancelledAt ?? null,
    },
  };
}
