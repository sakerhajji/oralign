// Run: node --test src/lib/onboarding/step-redirect.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { onboardingStepRedirect } from './step-redirect.ts';

test('right after e-mail verification the profile step stays open', () => {
  // Sign-up already filled name, phone and country: the clinic step is next.
  assert.equal(onboardingStepRedirect('/onboarding/profile', '/onboarding/clinic'), null);
  assert.equal(onboardingStepRedirect('/onboarding/profile', '/onboarding/profile'), null);
  assert.equal(onboardingStepRedirect('/onboarding/profile', '/onboarding/pending'), null);
});

test('an earlier step still to do comes first', () => {
  assert.equal(
    onboardingStepRedirect('/onboarding/profile', '/auth/verify-email'),
    '/auth/verify-email',
  );
  assert.equal(
    onboardingStepRedirect('/onboarding/clinic', '/onboarding/profile'),
    '/onboarding/profile',
  );
});

test('the forced password change, outside the list, always comes first', () => {
  assert.equal(
    onboardingStepRedirect('/onboarding/profile', '/onboarding/password'),
    '/onboarding/password',
  );
});

test('a finished account goes to the dashboard', () => {
  assert.equal(onboardingStepRedirect('/onboarding/profile', null), '/dashboard');
  assert.equal(onboardingStepRedirect('/onboarding/clinic', null), '/dashboard');
});
