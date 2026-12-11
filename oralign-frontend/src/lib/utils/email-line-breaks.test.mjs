// Run: node --test src/lib/utils/email-line-breaks.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported modules.)
//
// The phone drawer's account chip wraps a long email address instead of
// cutting it: it breaks after « @ » and before « . », « - », « _ », « + »
// (a <wbr> between the parts), never in the middle of a word.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { emailLineBreakParts } from './email-line-breaks.ts';

describe('emailLineBreakParts', () => {
  it('breaks after the @ and before every dot', () => {
    assert.deepEqual(emailLineBreakParts('cabinet.dentaire@gmail.com'), ['cabinet', '.dentaire@', 'gmail', '.com']);
  });

  it('breaks before a hyphen, an underscore and a plus', () => {
    assert.deepEqual(emailLineBreakParts('dr-ben_salah+oralign@clinique-sfax.tn'), [
      'dr', '-ben', '_salah', '+oralign@', 'clinique', '-sfax', '.tn',
    ]);
  });

  it('never loses or adds a character', () => {
    for (const email of ['a@b.co', 'x.y.z@sub.domain.example.org', '.lead@x', 'trail.@x.', 'a..b@c--d.e', 'nobreak', '@', '']) {
      assert.equal(emailLineBreakParts(email).join(''), email);
    }
  });

  it('never makes an empty part, even with a separator first or doubled', () => {
    for (const email of ['.lead@x', 'a..b@c--d.e', '@', '+tag@x.tn']) {
      assert.ok(emailLineBreakParts(email).every((part) => part.length > 0), email);
    }
  });

  it('leaves an address without a separator in one piece', () => {
    assert.deepEqual(emailLineBreakParts('nobreak'), ['nobreak']);
    assert.deepEqual(emailLineBreakParts(''), []);
  });

  it('keeps the @ at the end of its line, not at the start of the next', () => {
    const parts = emailLineBreakParts('praticien@oralign.com.tn');
    assert.equal(parts[0], 'praticien@');
    assert.ok(parts.slice(1).every((part) => !part.startsWith('@')));
  });
});
