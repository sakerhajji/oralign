import test from 'node:test';
import assert from 'node:assert/strict';
import { eventForHref } from './events.ts';

const BASE = 'https://aura.example/praticiens';

test('links that show intent have an event', () => {
  assert.equal(eventForHref('/signup', BASE), 'signup_click');
  assert.equal(eventForHref('/signup?from=pro', BASE), 'signup_click');
  assert.equal(eventForHref('/trouver-un-praticien', BASE), 'find_practitioner');
  assert.equal(eventForHref('/en/find-a-practitioner', BASE), 'find_practitioner');
  assert.equal(eventForHref('/ar/find-a-practitioner/', BASE), 'find_practitioner');
  assert.equal(eventForHref('https://wa.me/21600000000?text=x', BASE), 'whatsapp_click');
  assert.equal(eventForHref('tel:+21600000000', BASE), 'call_click');
});

test('ordinary, foreign and broken links have none', () => {
  assert.equal(eventForHref('/prix', BASE), null);
  assert.equal(eventForHref('/login', BASE), null);
  assert.equal(eventForHref('/signup/verify', BASE), null);
  assert.equal(eventForHref('https://other.example/signup', BASE), null);
  assert.equal(eventForHref('mailto:a@b.example', BASE), null);
  assert.equal(eventForHref('http://', BASE), null);
});
