// Run: node --test src/lib/orders/closed-request.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// A supplemental request an admin closed (canceled, cancelled, rejected)
// refuses every plan step (409). The order page shows it read-only
// (« Demande clôturée ») instead of buttons that can only fail: no
// approve / reject for the doctor, no send / renew and no « Nouveau
// plan » / « Créer le premier plan » for the planner. Nothing asks anyone
// to act on it either: no review badge in the order lists, no attention
// dot on the plan tab.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  CLOSED_REQUEST_STATUSES,
  actionablePlanStatus,
  isClosedSupplementalRequest,
  needsTreatmentAttention,
} from './closed-request.ts';
import { treatmentDomainDict } from '../i18n/dict.treatment-domain.ts';

const child = (status) => ({ status, parentOrderId: 'parent-1' });
const NBSP = String.fromCharCode(0xa0);

describe('isClosedSupplementalRequest', () => {
  it('closes a child that was canceled, cancelled or rejected', () => {
    assert.deepEqual([...CLOSED_REQUEST_STATUSES].sort(), ['canceled', 'cancelled', 'rejected']);
    for (const status of ['canceled', 'cancelled', 'rejected']) {
      assert.equal(isClosedSupplementalRequest(child(status)), true, status);
    }
  });

  it('keeps an open or finished child actionable (the API lets its steps through)', () => {
    for (const status of [
      'draft',
      'submitted',
      'treatment_planning',
      'treatment_plan_ready',
      'revision_requested',
      'treatment_approved',
      'paid',
      'fabrication',
      'shipped',
      'finished',
    ]) {
      assert.equal(isClosedSupplementalRequest(child(status)), false, status);
    }
  });

  it('never closes an initial case (no parent), whatever its status', () => {
    for (const parentOrderId of [undefined, null, '']) {
      for (const status of ['canceled', 'cancelled', 'rejected']) {
        assert.equal(isClosedSupplementalRequest({ status, parentOrderId }), false);
      }
    }
    assert.equal(isClosedSupplementalRequest(undefined), false);
    assert.equal(isClosedSupplementalRequest(null), false);
  });

  it('has the read-only card in French and English', () => {
    const { title, body } = treatmentDomainDict.treatmentReview.closedRequest;
    for (const leaf of [title, body]) assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr']);
    assert.equal(title.fr, 'Demande clôturée');
    assert.equal(title.en, 'Request closed');
    assert.ok(body.fr.startsWith(`Cette demande a été annulée ou refusée${NBSP}: `), body.fr);
    assert.match(body.en, /^This request was canceled or rejected: /);
  });

  it('never lets a French « : » start a wrapped line (no-break space before it)', () => {
    const { title, body, refusals } = treatmentDomainDict.treatmentReview.closedRequest;
    for (const leaf of [title, body, ...Object.values(refusals)]) {
      assert.doesNotMatch(leaf.fr, / :/, leaf.fr);
      assert.equal(leaf.fr.split(':').length - 1, leaf.fr.split(`${NBSP}:`).length - 1, leaf.fr);
    }
  });
});

const PLAN_STATUSES = ['pending', 'ready', 'approved', 'rejected'];
const OPEN_STATUSES = ['submitted', 'treatment_plan_ready', 'revision_requested', 'finished'];

describe('actionablePlanStatus (the review badge of the order lists)', () => {
  it('drops the plan status of a closed child, whatever it was', () => {
    for (const status of CLOSED_REQUEST_STATUSES) {
      for (const latestPlanStatus of PLAN_STATUSES) {
        const order = { ...child(status), latestPlanStatus };
        assert.equal(actionablePlanStatus(order), undefined, `${status}/${latestPlanStatus}`);
      }
    }
  });

  it('keeps it on an open or finished child', () => {
    for (const status of OPEN_STATUSES) {
      for (const latestPlanStatus of PLAN_STATUSES) {
        const order = { ...child(status), latestPlanStatus };
        assert.equal(actionablePlanStatus(order), latestPlanStatus, `${status}/${latestPlanStatus}`);
      }
    }
  });

  it('keeps it on an initial case, even canceled (its plan steps still go through)', () => {
    for (const parentOrderId of [undefined, null, '']) {
      const order = { status: 'canceled', parentOrderId, latestPlanStatus: 'ready' };
      assert.equal(actionablePlanStatus(order), 'ready');
    }
  });

  it('is undefined when no plan was started', () => {
    assert.equal(actionablePlanStatus(child('submitted')), undefined);
    assert.equal(actionablePlanStatus(child('canceled')), undefined);
  });
});

describe('needsTreatmentAttention (the dot on the plan tab)', () => {
  const PLANNERS = ['admin', 'super_admin', 'designer'];
  const dot = (role, latestPlanStatus, requestClosed = false) =>
    needsTreatmentAttention({ role, latestPlanStatus, requestClosed });

  it('asks the doctor to decide on a ready plan, and nothing else', () => {
    assert.equal(dot('dentist', 'ready'), true);
    for (const status of ['pending', 'approved', 'rejected']) {
      assert.equal(dot('dentist', status), false, status);
    }
  });

  it('tells a planner the doctor decided (approved or rejected)', () => {
    for (const role of PLANNERS) {
      assert.equal(dot(role, 'approved'), true, role);
      assert.equal(dot(role, 'rejected'), true, role);
      assert.equal(dot(role, 'ready'), false, role);
      assert.equal(dot(role, 'pending'), false, role);
    }
  });

  it('never lights on a closed supplemental request', () => {
    for (const role of ['dentist', ...PLANNERS]) {
      for (const status of PLAN_STATUSES) {
        assert.equal(dot(role, status, true), false, `${role}/${status}`);
      }
    }
  });

  it('stays off with no plan, no role or another role', () => {
    assert.equal(dot('dentist', undefined), false);
    assert.equal(dot('admin', undefined), false);
    assert.equal(dot(undefined, 'ready'), false);
    for (const status of PLAN_STATUSES) assert.equal(dot('technician', status), false, status);
  });
});

describe('order page wiring', () => {
  const review = readFileSync(
    new URL('../../components/orders/treatment-plan-review.tsx', import.meta.url),
    'utf8',
  );
  const page = readFileSync(
    new URL('../../app/dashboard/orders/[id]/page.tsx', import.meta.url),
    'utf8',
  );

  it('the page derives the closed state from the order and hides plan creation', () => {
    assert.match(page, /requestClosed=\{isClosedSupplementalRequest\(order\)\}/);
    assert.match(page, /const canCreate = isPlanner && !requestClosed;/);
    // Both create buttons (« Nouveau plan », « Créer le premier plan »).
    const section = page.slice(page.indexOf('function TreatmentPlansSection'));
    assert.equal(section.match(/\{canCreate && \(/g)?.length, 2);
    assert.doesNotMatch(section, /\{isPlanner && \(/);
    assert.match(section, /requestClosed=\{requestClosed\}/);
  });

  it('the review hides send / renew and approve / reject and shows the closed card', () => {
    assert.match(review, /const showApproval = isDoctor && !requestClosed;/);
    assert.match(review, /isPlanner &&\s*!requestClosed &&\s*\(review\.status === TreatmentPlanStatus\.PENDING/);
    assert.match(review, /\{requestClosed && <ClosedRequestCard \/>\}/);
    assert.match(review, /t\('treatmentReview\.closedRequest\.title'\)/);
    assert.match(review, /t\('treatmentReview\.closedRequest\.body'\)/);
  });

  it('the reject dialog closes on the closed-request refusal', () => {
    const submit = review.slice(review.indexOf('const submitReject'));
    const onError = submit.slice(submit.indexOf('onError'), submit.indexOf('};'));
    assert.match(onError, /isPlanRequestClosed\(extractApiError\(error\)\)/);
    assert.match(onError, /setRejectOpen\(false\)/);
  });

  it('the closed card is read first, under the plan header, and the approved banner drops « en fabrication »', () => {
    const body = review.slice(
      review.indexOf('export function TreatmentPlanReview'),
      review.indexOf('function ClosedRequestCard'),
    );
    const card = body.indexOf('{requestClosed && <ClosedRequestCard />}');
    assert.equal(body.split('<ClosedRequestCard />').length - 1, 1);
    assert.ok(body.indexOf('<PlanHeader') < card, 'under the plan header');
    for (const later of [
      '{isApproved && (',
      '<TreatmentViewerCard',
      '<TreatmentConversation',
      '<ApprovalActions',
    ]) {
      assert.ok(card < body.indexOf(later), later);
    }
    assert.equal(body.split('approvedBanner.inManufacturing').length - 1, 1);
    assert.match(
      body,
      /\{!requestClosed &&\s*` \$\{t\('treatmentReview\.approvedBanner\.inManufacturing'\)\}`\}/,
    );
  });

  it('the plan tab dot reads the closed state (the shared rule, no local copy)', () => {
    assert.match(
      page,
      /import \{\s*isClosedSupplementalRequest,\s*needsTreatmentAttention,\s*\} from '@\/lib\/orders\/closed-request';/,
    );
    assert.doesNotMatch(page, /function needsTreatmentAttention/);
    assert.match(
      page,
      /needsTreatmentAttention\(\{\s*role: user\?\.role,\s*latestPlanStatus: order\.latestPlanStatus,\s*requestClosed: isClosedSupplementalRequest\(order\),\s*\}\)/,
    );
  });

  it('the review badge of the order lists reads actionablePlanStatus', () => {
    const cells = readFileSync(
      new URL('../../components/orders/order-list-cells.tsx', import.meta.url),
      'utf8',
    );
    const badge = cells.slice(cells.indexOf('export function OrderReviewBadge'));
    assert.match(badge, /const status = actionablePlanStatus\(order\);/);
    assert.doesNotMatch(badge, /order\.latestPlanStatus/);
  });

  it('the page and the approve bar keep clear of the support bubble, and plan buttons are 44 px on phones', () => {
    // The bubble sits 16 px (24 px from md) + the safe area above the bottom,
    // 16 px (24 px from md) from the end edge, and is 56 px square.
    const bubble = readFileSync(
      new URL('../../components/support/support-bubble.tsx', import.meta.url),
      'utf8',
    );
    assert.match(bubble, /fixed bottom-\[calc\(16px\+env\(safe-area-inset-bottom\)\)\] right-4 z-40 grid size-14/);
    assert.match(bubble, /md:bottom-\[calc\(24px\+env\(safe-area-inset-bottom\)\)\] md:right-6 md:size-\[56px\]/);
    // Page bottom: 6rem (96 px) + the safe area at every width clears the
    // 72 px (80 px from md) the bubble takes.
    assert.match(
      page,
      /className="@container\/main flex flex-1 flex-col gap-6 p-4 pb-\[calc\(6rem\+env\(safe-area-inset-bottom\)\)\] lg:p-6 lg:pb-\[calc\(6rem\+env\(safe-area-inset-bottom\)\)\]"/,
    );
    // The pinned approve / reject bar, edge to edge like the page padding:
    // its buttons end 80 px (88 px from md) before the edge, 8 px clear of
    // the 72 px (80 px) the bubble takes.
    const bar = review.slice(review.indexOf('<div className="sticky bottom-0'));
    assert.match(bar, /^<div className="sticky bottom-0 -mx-4 [^"]*\bps-4 pe-20\b[^"]*\bmd:pe-\[5\.5rem\] lg:-mx-6 lg:ps-6"/);
    // Nothing else sets the side paddings, at any width.
    assert.doesNotMatch(bar.slice(0, bar.indexOf('>')), /\bpx-|\bsm:p[xes]-/);
    // On a phone both buttons share one line, level with the bubble: 20 px
    // under a 48 px button = its middle 44 px up, like the bubble's (16 + 28).
    assert.match(bar, /^[^>]*\bpb-\[calc\(1\.25rem\+env\(safe-area-inset-bottom\)\)\]/);
    assert.match(bar, /max-w-3xl grid-cols-\[minmax\(5\.75rem,2fr\)_minmax\(0,3fr\)\]/);
    // Plan pills, « Nouveau plan » and « Créer le premier plan ».
    assert.match(page, /const PLAN_TAB_TAP = 'h-11 sm:h-7 pointer-coarse:h-12';/);
    const section = page.slice(
      page.indexOf('function TreatmentPlansSection'),
      page.indexOf('function OrderDeleteAction'),
    );
    assert.equal(section.match(/size="sm"/g)?.length, 3);
    // The plan pills also cap at the row width (their name truncates).
    assert.equal(
      section.match(/className=\{`\$\{PLAN_TAB_TAP\} (?:max-w-full )?gap-2`\}/g)?.length,
      3,
    );
  });
});
