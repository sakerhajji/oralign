// Run: node --test src/lib/orders/ipr-steps.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// IPR by aligner step on the treatment odontogram: a contact holds one
// amount per step (12|11: 0.3 mm at step 12 + 0.1 mm at step 19 = 0.4),
// the editor checks the step and the amount, and the chair list reads
// the plan step by step.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  IPR_LOWER_ROW,
  IPR_MM_CHIPS,
  IPR_UPPER_ROW,
  allIprContacts,
  formatIprMm,
  groupIprByContact,
  groupIprByStep,
  iprArchTotals,
  iprContactFromAnchor,
  iprContactLabel,
  iprContactPlace,
  iprEntryInputs,
  iprHundredths,
  iprNoteStep,
  iprStepLimit,
  parseIprMm,
  readIprRow,
  validateIprDraft,
} from './ipr-steps.ts';

const row = (fromTooth, toTooth, value, step, note = null) => ({
  fromTooth,
  toTooth,
  value,
  step,
  note,
});

// The owner's reference chart (2026-12-11), stored in both tooth orders.
const EXAMPLE = [
  row(12, 11, '0.1', 19),
  row(11, 12, '0.3', 12),
  row(13, 12, '0.4', 6),
  row(11, 21, '0.1', 19),
  row(21, 11, '0.3', 12),
  row(21, 22, '0.1', 19),
  row(22, 23, '0.25', 12),
  row(23, 24, '0.4', 12),
  row(44, 43, '0.2', 17),
  row(43, 42, '0.2', 17),
  row(42, 41, '0.2', 17),
  row(41, 31, '0.5', 20),
  row(31, 32, '0.5', 20),
  row(32, 33, '0.5', 5),
  row(33, 34, '0.5', 7),
];

describe('chart geometry', () => {
  it('uses the same rows as the odontogram (tooth-contacts.ts)', () => {
    const source = readFileSync(
      new URL('../../components/orders/wizard/tooth-contacts.ts', import.meta.url),
      'utf8',
    );
    const half = (name) =>
      source
        .match(new RegExp(`export const ${name} = \\[([^\\]]*)\\]`))[1]
        .split(',')
        .map((n) => Number(n.trim()));
    assert.deepEqual(IPR_UPPER_ROW, [...half('UPPER_RIGHT'), ...half('UPPER_LEFT')]);
    assert.deepEqual(IPR_LOWER_ROW, [...half('LOWER_RIGHT'), ...half('LOWER_LEFT')]);
  });

  it('names a contact left|right in chart order and keys it by the right tooth', () => {
    assert.deepEqual(iprContactPlace(11, 12), {
      left: 12,
      right: 11,
      anchor: 11,
      arch: 'upper',
      index: 6,
    });
    assert.equal(iprContactLabel(iprContactPlace(21, 11)), '11|21');
    assert.equal(iprContactPlace(21, 11).anchor, 21);
    assert.equal(iprContactLabel(iprContactPlace(33, 32)), '32|33');
    assert.equal(iprContactPlace(41, 31).anchor, 31);
    assert.equal(iprContactPlace(18, 21), null);
    assert.equal(iprContactPlace(11, 41), null);
  });

  it('reads an anchor back into its contact', () => {
    assert.equal(iprContactLabel(iprContactFromAnchor(21)), '11|21');
    assert.equal(iprContactLabel(iprContactFromAnchor(31)), '41|31');
    assert.equal(iprContactLabel(iprContactFromAnchor(17)), '18|17');
    assert.equal(iprContactFromAnchor(18), null);
    assert.equal(iprContactFromAnchor(48), null);
  });

  it('lists the 30 contacts, upper row first', () => {
    const all = allIprContacts();
    assert.equal(all.length, 30);
    assert.equal(iprContactLabel(all[0]), '18|17');
    assert.equal(iprContactLabel(all[7]), '11|21');
    assert.equal(iprContactLabel(all[15]), '48|47');
    assert.equal(iprContactLabel(all[29]), '37|38');
  });
});

describe('amounts', () => {
  it('accepts a comma or a dot, two decimals at most, up to 1 mm', () => {
    assert.deepEqual(parseIprMm('0,3'), { ok: true, hundredths: 30, value: '0.3' });
    assert.deepEqual(parseIprMm('.25'), { ok: true, hundredths: 25, value: '0.25' });
    assert.deepEqual(parseIprMm(' 0.30 '), { ok: true, hundredths: 30, value: '0.3' });
    assert.deepEqual(parseIprMm('1'), { ok: true, hundredths: 100, value: '1' });
  });

  it('names what is wrong with a typed amount', () => {
    const problem = (raw) => parseIprMm(raw).problem;
    assert.equal(problem(''), 'empty');
    assert.equal(problem('  '), 'empty');
    assert.equal(problem('abc'), 'format');
    assert.equal(problem('0.'), 'format');
    assert.equal(problem('-0.2'), 'format');
    assert.equal(problem('0.125'), 'precision');
    assert.equal(problem('0'), 'zero');
    assert.equal(problem('0,00'), 'zero');
    assert.equal(problem('1.01'), 'tooLarge');
    assert.equal(problem('150'), 'tooLarge');
  });

  it('offers quick picks that are all valid', () => {
    for (const chip of IPR_MM_CHIPS) assert.equal(parseIprMm(chip).ok, true, chip);
  });

  it('formats per language, without trailing zeros', () => {
    assert.equal(formatIprMm(40, 'fr'), '0,4');
    assert.equal(formatIprMm(40, 'en'), '0.4');
    assert.equal(formatIprMm(25, 'fr'), '0,25');
    assert.equal(formatIprMm(100, 'en'), '1');
    assert.equal(formatIprMm(195, 'fr'), '1,95');
    assert.equal(formatIprMm(0, 'fr'), '0');
  });

  it('reads stored amounts leniently', () => {
    assert.equal(iprHundredths('0.20'), 20);
    assert.equal(iprHundredths('0,3'), 30);
    assert.equal(iprHundredths('S5'), null);
    assert.equal(iprHundredths(null), null);
  });
});

describe('rows written before steps', () => {
  it('keep their note, never turned into a step', () => {
    const entry = readIprRow(row(13, 12, '0.2', null, ' S5 '));
    assert.equal(entry.step, null);
    assert.equal(entry.note, 'S5');
    assert.equal(entry.hundredths, 20);
  });

  it('read the swapped early rows the right way round', () => {
    const entry = readIprRow(row(13, 12, '12', null, '0.3'));
    assert.equal(entry.hundredths, 30);
    assert.equal(entry.mm, '0.3');
    assert.equal(entry.note, '12');
  });

  it('are sent back exactly as stored', () => {
    const stored = row(13, 12, '12', null, '0.3');
    assert.deepEqual(iprEntryInputs([readIprRow(stored)]), [
      { step: null, value: '12', note: '0.3' },
    ]);
  });

  it('suggest a step only for a bare number within range', () => {
    assert.equal(iprNoteStep('5', 20), 5);
    assert.equal(iprNoteStep(' 12 ', 20), 12);
    assert.equal(iprNoteStep('21', 20), null);
    assert.equal(iprNoteStep('0', 20), null);
    assert.equal(iprNoteStep('S5', 20), null);
    assert.equal(iprNoteStep(null, 20), null);
  });
});

describe('grouping', () => {
  it('totals each contact, steps ascending, contacts in chart order', () => {
    const contacts = groupIprByContact(EXAMPLE);
    assert.deepEqual(
      [...contacts.values()].map((c) => iprContactLabel(c)),
      ['13|12', '12|11', '11|21', '21|22', '22|23', '23|24', '44|43', '43|42', '42|41', '41|31', '31|32', '32|33', '33|34'],
    );
    const incisors = contacts.get(11);
    assert.equal(incisors.totalHundredths, 40);
    assert.deepEqual(incisors.entries.map((e) => e.step), [12, 19]);
    assert.equal(contacts.get(21).totalHundredths, 40);
  });

  it('lists an old row after the steps of its contact', () => {
    const [contact] = groupIprByContact([row(11, 12, '0.2', null, '5'), row(12, 11, '0.1', 3)]).values();
    assert.deepEqual(contact.entries.map((e) => e.step), [3, null]);
    assert.equal(contact.totalHundredths, 30);
  });

  it('reads the plan step by step for the chair', () => {
    const groups = groupIprByStep(EXAMPLE);
    assert.deepEqual(groups.map((g) => g.step), [5, 6, 7, 12, 17, 19, 20]);
    const step12 = groups.find((g) => g.step === 12);
    assert.deepEqual(
      step12.items.map(({ place, entry }) => `${iprContactLabel(place)} ${entry.mm}`),
      ['12|11 0.3', '11|21 0.3', '22|23 0.25', '23|24 0.4'],
    );
    assert.equal(step12.totalHundredths, 125);
    const step5 = groups.find((g) => g.step === 5);
    assert.equal(iprContactLabel(step5.items[0].place), '32|33');
    assert.equal(step5.items[0].place.arch, 'lower');
  });

  it('puts the rows without a step in a last group', () => {
    const groups = groupIprByStep([row(13, 12, '0.2', null, 'S4'), row(12, 11, '0.1', 2)]);
    assert.deepEqual(groups.map((g) => g.step), [2, null]);
    assert.equal(groups[1].items[0].entry.note, 'S4');
  });

  it('totals each arch', () => {
    assert.deepEqual(iprArchTotals(EXAMPLE), { upper: 195, lower: 260 });
    assert.deepEqual(iprArchTotals([]), { upper: 0, lower: 0 });
  });

  it('ignores a row whose teeth are not neighbours', () => {
    assert.equal(groupIprByContact([row(11, 13, '0.2', 1)]).size, 0);
  });
});

describe('steps', () => {
  it("bounds a step by the arch's aligner count, else 1..99", () => {
    const plan = { totalUpperAligners: 20, totalLowerAligners: null };
    assert.deepEqual(iprStepLimit(plan, 'upper'), { max: 20, known: true });
    assert.deepEqual(iprStepLimit(plan, 'lower'), { max: 99, known: false });
    assert.deepEqual(iprStepLimit({ totalUpperAligners: 0 }, 'upper'), { max: 99, known: false });
  });

  it('checks a new entry: step required, in range, free on the contact; valid amount', () => {
    const context = { max: 20, takenSteps: [12] };
    assert.deepEqual(validateIprDraft({ step: '19', mm: '0,1' }, context), {
      ok: true,
      step: 19,
      value: '0.1',
    });
    const problem = (step, mm) => {
      const result = validateIprDraft({ step, mm }, context);
      return result.ok ? null : `${result.field}:${result.problem}`;
    };
    assert.equal(problem('', '0.2'), 'step:stepRequired');
    assert.equal(problem('0', '0.2'), 'step:stepRange');
    assert.equal(problem('21', '0.2'), 'step:stepRange');
    assert.equal(problem('2.5', '0.2'), 'step:stepRange');
    assert.equal(problem('12', '0.2'), 'step:stepTaken');
    assert.equal(problem('3', ''), 'mm:empty');
    assert.equal(problem('3', '1.5'), 'mm:tooLarge');
  });
});
