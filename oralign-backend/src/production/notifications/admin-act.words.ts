import { ProductionArch, ProductionEventType } from '@prisma/client';
import type { Lang } from '../../common/i18n/lang';
import { businessTimeOf, businessToday } from '../../common/time/business-day';
import { PRODUCTION_ARCHES } from '../production.constants';

/**
 * How the ADMINS read a technician's act, in both languages: the ONE place
 * shared by the bell rows (notifications/listeners/production-act-notices)
 * and the grouped e-mail (admin-digest.renderer), so the two never word
 * the same act differently. Pure: no I/O, no clock.
 */

type Words = { en: string; fr: string };

/** ProductionEventType → label; mirrors the FE `production.acts` dictionary. */
export const ACT_LABEL: Readonly<Record<ProductionEventType, Words>> = {
  [ProductionEventType.model_printed]: {
    en: 'Models printed',
    fr: 'Modèles imprimés',
  },
  [ProductionEventType.aligner_thermoformed]: {
    en: 'Aligners thermoformed',
    fr: 'Aligneurs thermoformés',
  },
  [ProductionEventType.aligner_cut]: {
    en: 'Aligners cut',
    fr: 'Aligneurs découpés',
  },
  [ProductionEventType.aligner_delivered]: {
    en: 'Aligners delivered',
    fr: 'Aligneurs livrés',
  },
};

const ARCH_LABEL: Readonly<Record<ProductionArch, Words>> = {
  [ProductionArch.upper]: { en: 'upper', fr: 'sup.' },
  [ProductionArch.lower]: { en: 'lower', fr: 'inf.' },
};

/** The role's wording when the account name is unknown (FE role label). */
const TECHNICIAN_FALLBACK: Words = { en: 'Technician', fr: 'Technicienne' };

/**
 * 'sup.' | 'inf.' | 'sup. + inf.' / 'upper' | 'lower' | 'upper + lower':
 * upper first whatever the input order, each arch once.
 */
export function archesLabel(
  arches: readonly ProductionArch[],
  lang: Lang,
): string {
  return PRODUCTION_ARCHES.filter((arch) => arches.includes(arch))
    .map((arch) => ARCH_LABEL[arch][lang])
    .join(' + ');
}

/** 'étape 5' / 'étapes 1–10'; 'step 5' / 'steps 1–10' (en dash, like the batch notices). */
export function stepsLabel(from: number, to: number, lang: Lang): string {
  if (from === to) return lang === 'fr' ? `étape ${from}` : `step ${from}`;
  return lang === 'fr' ? `étapes ${from}–${to}` : `steps ${from}–${to}`;
}

/** { day: 'DD/MM/YYYY', time: 'HH:mm' } of `instant` on the Africa/Tunis wall clock. */
export function tunisClock(instant: Date): { day: string; time: string } {
  const [year, month, day] = businessToday(instant).split('-');
  return { day: `${day}/${month}/${year}`, time: businessTimeOf(instant) };
}

/** The trimmed createdByName snapshot, else 'Technicienne' / 'Technician'. */
export function technicianLabel(
  name: string | null | undefined,
  lang: Lang,
): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed || TECHNICIAN_FALLBACK[lang];
}
