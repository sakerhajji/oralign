import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readPlanSystemMessage } from './plan-system-message.ts';

test('reads the lines the server writes', () => {
  assert.deepEqual(readPlanSystemMessage('PLAN READY for review'), { kind: 'planReady' });
  assert.deepEqual(readPlanSystemMessage('PLAN APPROVED'), { kind: 'planApproved' });
  assert.deepEqual(readPlanSystemMessage('Replacement plan created → Plan v2'), {
    kind: 'replacement',
    name: 'Plan v2',
  });
  assert.deepEqual(
    readPlanSystemMessage(
      'Plan v2 draft created from the rejected plan. Edit it, then mark it ready for doctor review.',
    ),
    { kind: 'draftFromRejected', name: 'Plan v2' },
  );
});

test('keeps the doctor\u2019s reason whole, line breaks included', () => {
  assert.deepEqual(
    readPlanSystemMessage('Treatment plan rejected.\nReason: Trop d\u2019IPR.\nRevoir la 12.'),
    { kind: 'planRejected', reason: 'Trop d\u2019IPR.\nRevoir la 12.' },
  );
});

test('leaves anything else as written', () => {
  assert.equal(readPlanSystemMessage('Bonjour docteur'), null);
  assert.equal(readPlanSystemMessage(''), null);
  assert.equal(readPlanSystemMessage(null), null);
});
