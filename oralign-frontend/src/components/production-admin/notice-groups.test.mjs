// Run: node --test src/components/production-admin/notice-groups.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The Notifications view shows one block per delivery with its channels,
// and puts the common send errors into words.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { groupNotices, noticeErrorKind } from './notice-groups.ts';

const notice = (id, declarationId, channel, extra = {}) => ({
  id,
  orderId: `o-${declarationId}`,
  orderCode: `Code_${declarationId}`,
  declarationId,
  eventIds: ['e'],
  kind: 'delivered',
  channel,
  status: 'sent',
  skipReason: null,
  recipientAddress: null,
  attempts: 0,
  lastError: null,
  notBefore: '2026-12-15T10:00:00.000Z',
  sentAt: null,
  createdAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
  retryable: false,
  ...extra,
});

describe('groupNotices', () => {
  it('puts the two channels of a delivery in one group, the app first', () => {
    const groups = groupNotices([
      notice('1', 'd1', 'email'),
      notice('2', 'd1', 'in_app'),
      notice('3', 'd2', 'email'),
    ]);
    assert.equal(groups.length, 2);
    assert.deepEqual(
      groups[0].notices.map((n) => n.id),
      ['2', '1'],
    );
    assert.equal(groups[0].orderCode, 'Code_d1');
    assert.deepEqual(
      groups[1].notices.map((n) => n.id),
      ['3'],
    );
  });

  it('keeps the server order of the groups (newest first)', () => {
    const groups = groupNotices([
      notice('1', 'b', 'in_app'),
      notice('2', 'a', 'in_app'),
      notice('3', 'b', 'email'),
    ]);
    assert.deepEqual(
      groups.map((g) => g.key),
      ['b:delivered', 'a:delivered'],
    );
  });

  it('keeps a delivery and its correction apart', () => {
    const groups = groupNotices([
      notice('1', 'd1', 'in_app', { kind: 'correction' }),
      notice('2', 'd1', 'in_app'),
    ]);
    assert.deepEqual(
      groups.map((g) => g.kind),
      ['correction', 'delivered'],
    );
  });

  it('dates the group at its earliest notice', () => {
    const [group] = groupNotices([
      notice('1', 'd1', 'in_app', { createdAt: '2026-12-15T10:00:05.000Z' }),
      notice('2', 'd1', 'email', { createdAt: '2026-12-15T10:00:01.000Z' }),
    ]);
    assert.equal(group.createdAt, '2026-12-15T10:00:01.000Z');
  });

  it('returns nothing for an empty page', () => {
    assert.deepEqual(groupNotices([]), []);
  });
});

describe('noticeErrorKind', () => {
  const cases = [
    ['SMTP 550 5.1.1 <a@b.tn>: Recipient address rejected: User unknown', 'recipient'],
    ['Can\'t send mail - all recipients were rejected: 553 mailbox not found', 'recipient'],
    ['connect ETIMEDOUT 185.224.137.10:465', 'network'],
    ['getaddrinfo ENOTFOUND smtp.hostinger.com', 'network'],
    ['Greeting never received', 'network'],
    ['Invalid login: 535 5.7.8 Error: authentication failed', 'auth'],
    ['554 5.7.1 Message rejected as spam', 'blocked'],
    ['552 5.2.2 Mailbox full', 'full'],
    ['421 4.7.0 Try again later, closing connection', 'temporary'],
    ['interrupted', 'interrupted'],
  ];
  for (const [text, kind] of cases) {
    it(`reads « ${text} » as ${kind}`, () => {
      assert.equal(noticeErrorKind(text), kind);
    });
  }

  it('leaves an unknown error to its raw text', () => {
    assert.equal(noticeErrorKind('Unknown error'), null);
    assert.equal(noticeErrorKind('Prisma P2025'), null);
  });

  it('has nothing to say without an error', () => {
    assert.equal(noticeErrorKind(null), null);
    assert.equal(noticeErrorKind(''), null);
    assert.equal(noticeErrorKind('   '), null);
  });
});
