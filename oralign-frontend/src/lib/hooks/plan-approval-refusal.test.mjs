// Run: node --test src/lib/hooks/plan-approval-refusal.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// Every plan step on a supplemental request an admin has closed (create,
// send, renew, approve, reject) gets 409 SUPPLEMENTAL_CHARGE_NOT_ALLOWED
// with an English-only message. The toast words it from the dictionary in
// the user's language, step by step, never with the supplemental
// « amount » copy of the same code.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  isPlanRequestClosed,
  PLAN_STEP_CLOSED_KEYS,
  planStepRefusalKey,
} from './plan-approval-refusal.ts';
import { treatmentDomainDict } from '../i18n/dict.treatment-domain.ts';
import { supplementalOrdersDomainDict } from '../i18n/dict.supplemental-orders-domain.ts';

const STEPS = ['create', 'send', 'renew', 'approve', 'reject'];
const CLOSED = { status: 409, errorCode: 'SUPPLEMENTAL_CHARGE_NOT_ALLOWED' };
// The FR copy keeps « : » on the line of the word before it (no-break space).
const NBSP = String.fromCharCode(0xa0);

const leafAt = (dict, path) =>
  path.split('.').reduce((node, part) => (node ? node[part] : undefined), dict);

describe('planStepRefusalKey', () => {
  it('words the closed-request 409 of each step from the dictionary', () => {
    assert.deepEqual(Object.keys(PLAN_STEP_CLOSED_KEYS).sort(), [...STEPS].sort());
    for (const step of STEPS) {
      assert.equal(
        planStepRefusalKey(step, CLOSED),
        `treatmentReview.closedRequest.refusals.${step}`,
        step,
      );
    }
    assert.equal(isPlanRequestClosed(CLOSED), true);
  });

  it('leaves every other error to the caller', () => {
    for (const info of [
      { status: 409, errorCode: 'PAYMENT_CHARGE_CHANGED' },
      { status: 409, errorCode: null },
      // The same code on a 400 is a review DTO refusal, not this one.
      { status: 400, errorCode: 'SUPPLEMENTAL_CHARGE_NOT_ALLOWED' },
      { status: 400, errorCode: 'PLAN_TOTALS_REQUIRED' },
      { status: null, errorCode: null },
      { status: 403, errorCode: null },
    ]) {
      assert.equal(isPlanRequestClosed(info), false, JSON.stringify(info));
      for (const step of STEPS) {
        assert.equal(planStepRefusalKey(step, info), null, `${step} ${JSON.stringify(info)}`);
      }
    }
  });

  it('has the words of each step in French and English', () => {
    const expected = {
      create: [
        `Cette demande est clôturée${NBSP}: aucun plan ne peut être créé.`,
        'This request is closed: no treatment plan can be created.',
      ],
      send: [
        `Cette demande est clôturée${NBSP}: son plan ne peut plus être envoyé.`,
        'This request is closed: its plan can no longer be sent.',
      ],
      renew: [
        `Cette demande est clôturée${NBSP}: aucune nouvelle version du plan ne peut être créée.`,
        'This request is closed: no new plan version can be created.',
      ],
      approve: [
        `Cette demande est clôturée${NBSP}: son plan ne peut plus être approuvé.`,
        'This request is closed: its plan can no longer be approved.',
      ],
      reject: [
        `Cette demande est clôturée${NBSP}: son plan ne peut plus être rejeté.`,
        'This request is closed: its plan can no longer be rejected.',
      ],
    };
    for (const step of STEPS) {
      const leaf = leafAt(treatmentDomainDict, PLAN_STEP_CLOSED_KEYS[step]);
      assert.ok(leaf, `${PLAN_STEP_CLOSED_KEYS[step]} is missing`);
      assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr']);
      assert.equal(leaf.fr, expected[step][0]);
      assert.equal(leaf.en, expected[step][1]);
    }
  });

  it('does not reuse the supplemental « amount » copy of the same code', () => {
    const amountCopy =
      supplementalOrdersDomainDict.supplemental.errors.SUPPLEMENTAL_CHARGE_NOT_ALLOWED;
    for (const step of STEPS) {
      const leaf = leafAt(treatmentDomainDict, PLAN_STEP_CLOSED_KEYS[step]);
      assert.notEqual(leaf.fr, amountCopy.fr);
      assert.doesNotMatch(leaf.fr, /montant/);
      assert.doesNotMatch(leaf.en, /amount/);
    }
  });
});

describe('use-treatment-plans wiring', () => {
  const source = readFileSync(new URL('./use-treatment-plans.ts', import.meta.url), 'utf8');
  const hookSource = (name, next) => {
    const start = source.indexOf(`export function ${name}`);
    const end = source.indexOf(`export function ${next}`);
    assert.ok(start >= 0 && end > start, `${name} not found`);
    return source.slice(start, end);
  };

  it('maps the refusal first, then reloads the orders', () => {
    const helper = source.slice(
      source.indexOf('function toastPlanRequestClosed'),
      source.indexOf('function cachedPlanStatus'),
    );
    assert.match(helper, /planStepRefusalKey\(step, extractApiError\(err\)\)/);
    assert.match(helper, /invalidateQueries\(\{ queryKey: orderKeys\.all \}\)/);
    assert.match(helper, /toast\.error\(t\(key\)\)/);
  });

  for (const [name, next, steps, fallback] of [
    ['useCreateTreatmentPlan', 'useUpdateResultViewUrl', ["'create'"], 'supplementalErrorMessage(err, t)'],
    ['useMarkTreatmentPlanReady', 'useApproveTreatmentPlan', ["'renew'", "'send'"], 'extractApiErrorMessage(err)'],
    ['useApproveTreatmentPlan', 'useRejectTreatmentPlan', ["'approve'"], 'extractApiErrorMessage(err)'],
    ['useRejectTreatmentPlan', 'useUploadMovementTableImage', ["'reject'"], 'extractApiErrorMessage(err)'],
  ]) {
    it(`${name} words the closed request before any other message`, () => {
      const hook = hookSource(name, next);
      const onError = hook.slice(hook.indexOf('onError'));
      const mapped = onError.indexOf('toastPlanRequestClosed(queryClient, t, ');
      const raw = onError.indexOf(`toast.error(${fallback})`);
      assert.ok(mapped >= 0, `${name}: the closed request is not mapped`);
      assert.ok(raw > mapped, `${name}: another message is shown before the mapping`);
      for (const step of steps) assert.ok(onError.includes(step), `${name}: step ${step}`);
    });
  }

  it('tells a renewal (rejected plan) from a send', () => {
    const hook = hookSource('useMarkTreatmentPlanReady', 'useApproveTreatmentPlan');
    assert.match(
      hook,
      /cachedPlanStatus\(queryClient, sourceId\) === TreatmentPlanStatus\.REJECTED\s*\?\s*'renew'\s*:\s*'send'/,
    );
  });
});
