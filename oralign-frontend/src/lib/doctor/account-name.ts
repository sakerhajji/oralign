/**
 * The name an account is saved under. A practitioner's name gets the
 * « Dr. » title; a clinic's name is kept as typed (« SOS Dentaire » must
 * not become « Dr. Sos Dentaire »).
 *
 * Pure module (no imports): tested with `node --test`
 * (account-name.test.mjs).
 */

export type AccountKind = 'doctor' | 'clinic';

/** Same limit as the API (User.fullName, title included). */
export const ACCOUNT_NAME_MAX_LENGTH = 120;

const DOCTOR_TITLE = /^dr\.?$/i;

function words(raw: string): string[] {
  return raw.trim().split(/\s+/).filter(Boolean);
}

/**
 * « saker HAJJI » and « dr. saker hajji » both give « Dr. Saker Hajji »:
 * a typed title is dropped, each word is capitalised, one title is added.
 */
export function doctorAccountName(raw: string): string {
  const parts = words(raw);
  const nameWords = parts.length > 0 && DOCTOR_TITLE.test(parts[0]) ? parts.slice(1) : parts;
  const titleCased = nameWords
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
  return `Dr. ${titleCased}`;
}

/** « SOS  Dentaire Lac » gives « SOS Dentaire Lac »: spaces tidied, casing kept. */
export function clinicAccountName(raw: string): string {
  return words(raw).join(' ');
}

export function accountName(raw: string, kind: AccountKind): string {
  return kind === 'clinic' ? clinicAccountName(raw) : doctorAccountName(raw);
}

/**
 * Sign-up gives every practitioner the « Dr. » title and never a clinic,
 * so an account name without it is a clinic's. Used to suggest the clinic
 * name in the onboarding clinic step.
 */
export function isClinicAccountName(fullName: string | null | undefined): boolean {
  const first = words(fullName ?? '')[0];
  return first !== undefined && !DOCTOR_TITLE.test(first);
}
