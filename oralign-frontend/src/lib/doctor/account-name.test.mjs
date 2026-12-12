// Run: node --test src/lib/doctor/account-name.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  accountName,
  clinicAccountName,
  doctorAccountName,
  isClinicAccountName,
} from './account-name.ts';

test('a practitioner gets the « Dr. » title exactly once, words capitalised', () => {
  assert.equal(doctorAccountName('saker hajji'), 'Dr. Saker Hajji');
  assert.equal(doctorAccountName('  DR SAKER   HAJJI '), 'Dr. Saker Hajji');
  assert.equal(doctorAccountName('dr. saker hajji'), 'Dr. Saker Hajji');
  assert.equal(doctorAccountName('Dr. Saker Hajji'), 'Dr. Saker Hajji');
  // « Driss » merely starts with the letters: it is a name, not a title.
  assert.equal(doctorAccountName('driss ben ali'), 'Dr. Driss Ben Ali');
});

test('a clinic keeps its name as typed, spaces tidied, no title', () => {
  assert.equal(clinicAccountName('  SOS   Dentaire Lac '), 'SOS Dentaire Lac');
  assert.equal(clinicAccountName('Clinique les Pins'), 'Clinique les Pins');
});

test('accountName picks the rule from the account kind', () => {
  assert.equal(accountName('amel ben salah', 'doctor'), 'Dr. Amel Ben Salah');
  assert.equal(accountName('Clinique les Pins', 'clinic'), 'Clinique les Pins');
});

test('an account name without the title is a clinic', () => {
  assert.equal(isClinicAccountName('Clinique les Pins'), true);
  assert.equal(isClinicAccountName('Dr. Saker Hajji'), false);
  assert.equal(isClinicAccountName('dr Saker Hajji'), false);
  assert.equal(isClinicAccountName('Driss Ben Ali'), true);
  assert.equal(isClinicAccountName(''), false);
  assert.equal(isClinicAccountName(null), false);
});
