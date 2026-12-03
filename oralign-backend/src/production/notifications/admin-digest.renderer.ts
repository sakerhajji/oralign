import type { ProductionArch, ProductionEventType } from '@prisma/client';
import type { Lang } from '../../common/i18n/lang';
import type { ProductionActsDigestEmailArgs } from '../../mail/templates';
import { PRODUCTION_ARCHES } from '../production.constants';
import {
  ACT_LABEL,
  archesLabel,
  stepsLabel,
  technicianLabel,
  tunisClock,
} from './admin-act.words';
import type { DigestEventRow } from './admin-digest.store';

/**
 * The admins' digest e-mail of a technician's acts on one case, as pure
 * functions: which lines it lists and how each one reads, in the e-mail's
 * language. The act is worded by admin-act.words.ts, shared with the
 * admins' bell rows, so the two never disagree. templates.ts only lays the
 * result out. Never a note or a cancel reason.
 */

/** One declaration's live rows = one line. */
export interface DigestLine {
  declarationId: string;
  act: ProductionEventType;
  /** Upper first. */
  arches: ProductionArch[];
  stepFrom: number;
  stepTo: number;
  performedAt: Date;
  technicianName: string | null;
}

/**
 * The live rows (cancelledAt === null; a cancelled row passed in is
 * ignored) grouped by declaration, oldest act first: performedAt, then the
 * declaration's first createdAt, then declarationId. A declaration whose
 * one arch was cancelled shows only its live arch; a fully cancelled one is
 * absent.
 */
export function buildDigestLines(
  liveRows: readonly DigestEventRow[],
): DigestLine[] {
  const groups = new Map<string, DigestEventRow[]>();
  for (const row of liveRows) {
    if (row.cancelledAt !== null) continue;
    const group = groups.get(row.declarationId);
    if (group) group.push(row);
    else groups.set(row.declarationId, [row]);
  }
  const lines = [...groups.values()].map((rows) => {
    const first = rows[0];
    const arches = new Set(rows.map((row) => row.arch));
    return {
      line: {
        declarationId: first.declarationId,
        act: first.type,
        arches: PRODUCTION_ARCHES.filter((arch) => arches.has(arch)),
        stepFrom: first.stepFrom,
        stepTo: first.stepTo,
        performedAt: first.performedAt,
        technicianName: first.createdByName,
      } satisfies DigestLine,
      createdAt: Math.min(...rows.map((row) => row.createdAt.getTime())),
    };
  });
  lines.sort(
    (a, b) =>
      a.line.performedAt.getTime() - b.line.performedAt.getTime() ||
      a.createdAt - b.createdAt ||
      (a.line.declarationId < b.line.declarationId
        ? -1
        : a.line.declarationId > b.line.declarationId
          ? 1
          : 0),
  );
  return lines.map((entry) => entry.line);
}

/**
 * The template's arguments in one language. Each act reads
 * label = "28/11/2026 14:30" (Africa/Tunis) and
 * value = "Aligneurs thermoformés · sup. + inf. · étapes 1–10 · Amira".
 */
export function renderDigestEmail(
  lines: readonly DigestLine[],
  lang: Lang,
  context: {
    adminName: string;
    orderCode: string;
    patientName: string;
    caseSheetUrl: string;
  },
): ProductionActsDigestEmailArgs {
  return {
    adminName: context.adminName,
    orderCode: context.orderCode,
    patientName: context.patientName,
    caseSheetUrl: context.caseSheetUrl,
    acts: lines.map((line) => {
      const { day, time } = tunisClock(line.performedAt);
      return {
        label: `${day} ${time}`,
        value: [
          ACT_LABEL[line.act][lang],
          archesLabel(line.arches, lang),
          stepsLabel(line.stepFrom, line.stepTo, lang),
          technicianLabel(line.technicianName, lang),
        ].join(' · '),
      };
    }),
  };
}
