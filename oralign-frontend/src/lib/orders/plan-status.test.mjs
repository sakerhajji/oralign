// Run: node --test src/lib/orders/plan-status.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// The plan tabs of the order page printed the raw plan status (READY,
// APPROVED…) in every language, the French UI included. They now read the
// same words as the plan header badge (« Prêt pour examen »): both go
// through planStatusLabelKey.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { PLAN_STATUS_LABEL_KEYS, planStatusLabelKey } from './plan-status.ts';
import { treatmentDomainDict } from '../i18n/dict.treatment-domain.ts';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

// The enum itself cannot be imported here (type stripping refuses
// `enum`), so its values are read from the source.
const enumBody = read('../types/treatment-plan.ts').match(
  /export enum TreatmentPlanStatus \{([^}]*)\}/,
);
const STATUSES = [...enumBody[1].matchAll(/=\s*'([^']+)'/g)].map((m) => m[1]);

// What t() finds for a key: dict.ts spreads treatmentDomainDict at its root.
const leafOf = (key) => key.split('.').reduce((node, part) => node?.[part], treatmentDomainDict);

describe('planStatusLabelKey', () => {
  it('has a key for every plan status, and nothing else', () => {
    assert.deepEqual(STATUSES.sort(), ['approved', 'pending', 'ready', 'rejected']);
    assert.deepEqual(Object.keys(PLAN_STATUS_LABEL_KEYS).sort(), STATUSES);
    for (const status of STATUSES) {
      assert.equal(planStatusLabelKey(status), PLAN_STATUS_LABEL_KEYS[status], status);
    }
  });

  it('points at words in both app languages, never the raw status', () => {
    for (const status of STATUSES) {
      const leaf = leafOf(planStatusLabelKey(status));
      assert.ok(leaf, `${status}: no dictionary entry`);
      assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr'], status);
      assert.ok(leaf.en.trim() && leaf.fr.trim(), status);
      assert.notEqual(leaf.fr.toLowerCase(), status, status);
    }
  });

  it('reads the plan header words', () => {
    const words = Object.fromEntries(
      STATUSES.map((status) => [status, leafOf(planStatusLabelKey(status))]),
    );
    assert.deepEqual(words.ready, { en: 'Ready for review', fr: 'Prêt pour examen' });
    assert.deepEqual(words.pending, { en: 'Pending', fr: 'En attente' });
    assert.deepEqual(words.approved, { en: 'Approved', fr: 'Approuvé' });
    assert.deepEqual(words.rejected, { en: 'Rejected', fr: 'Rejeté' });
  });
});

describe('where the status is shown', () => {
  it('labels each plan tab of the order page with the translated words', () => {
    const page = read('../../app/dashboard/orders/[id]/page.tsx');
    const start = page.indexOf('{plans.map((p) => (');
    assert.ok(start > 0, 'plan tabs not found');
    const tab = page.slice(start, page.indexOf('</Button>', start));
    assert.match(tab, /\{t\(planStatusLabelKey\(p\.status\)\)\}/);
    assert.doesNotMatch(tab, /\{p\.status\}/, 'raw status printed again');
    // A small pill, in the label's own case (« PRÊT POUR EXAMEN » shouts).
    const pill = tab.match(/<span className="([^"]*)">\s*\{t\(planStatusLabelKey/);
    assert.ok(pill, 'status pill not found');
    assert.match(pill[1], /text-\[10px\]/);
    assert.match(pill[1], /\bshrink-0\b/);
    assert.doesNotMatch(pill[1], /\buppercase\b/);
  });

  it('labels the plan header badge through the same keys', () => {
    const review = read('../../components/orders/treatment-plan-review.tsx');
    const start = review.indexOf('function StatusBadge(');
    assert.ok(start > 0, 'StatusBadge not found');
    const badge = review.slice(start, review.indexOf('\n}', start));
    assert.match(badge, /t\(planStatusLabelKey\(status\)\)/);
    assert.doesNotMatch(review, /'treatmentReview\.status\./, 'status keys hard-coded again');
  });
});
