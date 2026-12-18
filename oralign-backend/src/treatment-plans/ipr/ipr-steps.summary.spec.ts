import {
  displayIprValue,
  formatIprMm,
  groupIprByStep,
  iprArchTotals,
  iprContactPlace,
  iprHundredths,
  summarizeIprContacts,
  type IprRowView,
} from './ipr-steps.summary';

const row = (
  fromTooth: number,
  toTooth: number,
  value: string,
  step: number | null,
  note: string | null = null,
): IprRowView => ({ fromTooth, toTooth, value, step, note });

// The owner's reference chart (planning software screenshot, 2026-12-11).
const OWNER_EXAMPLE: IprRowView[] = [
  row(12, 11, '0.1', 19),
  row(12, 11, '0.3', 12),
  row(13, 12, '0.4', 6),
  row(11, 21, '0.1', 19),
  row(11, 21, '0.3', 12),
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

describe('iprContactPlace', () => {
  it('names a contact by its teeth in chart order, whichever way it was stored', () => {
    expect(iprContactPlace(11, 12)).toEqual({
      left: 12,
      right: 11,
      arch: 'upper',
      index: 6,
    });
    expect(iprContactPlace(21, 11)).toEqual({
      left: 11,
      right: 21,
      arch: 'upper',
      index: 7,
    });
    expect(iprContactPlace(33, 32)).toEqual({
      left: 32,
      right: 33,
      arch: 'lower',
      index: 9,
    });
  });

  it('is null for teeth that are not neighbours', () => {
    expect(iprContactPlace(18, 21)).toBeNull();
    expect(iprContactPlace(11, 41)).toBeNull();
  });
});

describe('amounts', () => {
  it('reads stored amounts leniently, to the hundredth', () => {
    expect(iprHundredths('0.25')).toBe(25);
    expect(iprHundredths('0,3')).toBe(30);
    expect(iprHundredths('.1')).toBe(10);
    expect(iprHundredths('0.20')).toBe(20);
    expect(iprHundredths('S5')).toBeNull();
  });

  it('formats per language without trailing zeros', () => {
    expect(formatIprMm(40, 'fr')).toBe('0,4');
    expect(formatIprMm(40, 'en')).toBe('0.4');
    expect(formatIprMm(25, 'fr')).toBe('0,25');
    expect(formatIprMm(100, 'en')).toBe('1');
    expect(formatIprMm(0, 'fr')).toBe('0');
    expect(formatIprMm(195, 'fr')).toBe('1,95');
  });

  it('displays a non-numeric legacy amount as typed', () => {
    expect(displayIprValue('0.20', 'fr')).toBe('0,2');
    expect(displayIprValue(' mid ', 'fr')).toBe('mid');
  });
});

describe('summarizeIprContacts', () => {
  it('totals each contact and sorts its steps, contacts in chart order', () => {
    const contacts = summarizeIprContacts(OWNER_EXAMPLE);
    expect(contacts.map((c) => `${c.left}|${c.right}`)).toEqual([
      '13|12',
      '12|11',
      '11|21',
      '21|22',
      '22|23',
      '23|24',
      '44|43',
      '43|42',
      '42|41',
      '41|31',
      '31|32',
      '32|33',
      '33|34',
    ]);
    const incisors = contacts.find((c) => c.left === 12 && c.right === 11);
    expect(incisors?.totalHundredths).toBe(40);
    expect(incisors?.entries.map((e) => e.step)).toEqual([12, 19]);
  });

  it('merges both storage orders of one contact and lists a legacy row last', () => {
    const [contact] = summarizeIprContacts([
      row(11, 12, '0.2', null, '5'),
      row(12, 11, '0.1', 3),
    ]);
    expect(contact.entries.map((e) => e.step)).toEqual([3, null]);
    expect(contact.totalHundredths).toBe(30);
  });
});

describe('groupIprByStep / iprArchTotals', () => {
  it('lists the chair view by step, contacts in chart order', () => {
    const groups = groupIprByStep(OWNER_EXAMPLE);
    expect(groups.map((g) => g.step)).toEqual([5, 6, 7, 12, 17, 19, 20]);
    const step12 = groups.find((g) => g.step === 12);
    expect(step12?.items.map((i) => `${i.left}|${i.right} ${i.value}`)).toEqual(
      ['12|11 0.3', '11|21 0.3', '22|23 0.25', '23|24 0.4'],
    );
    expect(groups.find((g) => g.step === 5)?.items).toEqual([
      { left: 32, right: 33, arch: 'lower', value: '0.5', note: null },
    ]);
  });

  it('reads an early swapped row the right way round', () => {
    const [group] = groupIprByStep([row(13, 12, '12', null, '0.3')]);
    expect(group.items[0]).toMatchObject({ value: '0.3', note: '12' });
    expect(iprArchTotals([row(13, 12, '12', null, '0.3')]).upper).toBe(30);
    // Any value past 1 mm is a step: "2" / "0.3" is step 2, 0.3 mm.
    const [two] = groupIprByStep([row(13, 12, '2', null, '0.3')]);
    expect(two.items[0]).toMatchObject({ value: '0.3', note: '2' });
    // A plausible amount stays an amount: "1" / "0.3" is not swapped.
    const [one] = groupIprByStep([row(13, 12, '1', null, '0.3')]);
    expect(one.items[0]).toMatchObject({ value: '1', note: '0.3' });
  });

  it('puts the rows without a step in a last group', () => {
    const groups = groupIprByStep([
      row(13, 12, '0.2', null, 'S4'),
      row(12, 11, '0.1', 2),
    ]);
    expect(groups.map((g) => g.step)).toEqual([2, null]);
    expect(groups[1].items[0].note).toBe('S4');
  });

  it('totals each arch', () => {
    expect(iprArchTotals(OWNER_EXAMPLE)).toEqual({ upper: 195, lower: 260 });
  });
});
