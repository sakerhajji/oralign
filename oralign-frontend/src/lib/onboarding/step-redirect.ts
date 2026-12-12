/**
 * Which onboarding screen a user may stay on. Pure module (no imports):
 * tested with `node --test` (step-redirect.test.mjs).
 */

/** The onboarding screens, in the order a new account goes through them. */
export const ONBOARDING_STEPS = [
  '/auth/verify-email',
  '/onboarding/profile',
  '/onboarding/clinic',
  '/onboarding/pending',
] as const;

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** Where a user goes once onboarding is finished. */
export const ONBOARDING_DONE_PATH = '/dashboard';

/**
 * Where a user standing on `current` must be sent, or null to stay.
 * `next` is the first step still to do (nextOnboardingPath), null once
 * onboarding is finished.
 *
 * - Finished: the dashboard (a stale bookmark must not reopen a form).
 * - An earlier step is still to do, or a step outside this list (the
 *   forced password change): go there first.
 * - Otherwise stay. A step already done may be shown again while a later
 *   one is pending: that is how the profile step (photo) appears right
 *   after e-mail verification, though sign-up already filled the name,
 *   phone and country it checks.
 */
export function onboardingStepRedirect(
  current: OnboardingStep,
  next: string | null,
): string | null {
  if (next === null) return ONBOARDING_DONE_PATH;
  const nextIndex = ONBOARDING_STEPS.indexOf(next as OnboardingStep);
  const isLaterStep = nextIndex >= ONBOARDING_STEPS.indexOf(current);
  return isLaterStep ? null : next;
}
