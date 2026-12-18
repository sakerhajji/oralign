import { AppException } from '../../common/exceptions/app.exception';
import {
  assertIprContact,
  assertTotalsCoverIprSteps,
  IPR_ERROR,
  IPR_STEP_FALLBACK_MAX,
  iprArchOf,
  iprStepLimit,
  normalizeIprMm,
  validateIprEntries,
} from './ipr-steps.rules';

/** The thrown AppException, for its status / code / details. */
function thrown(fn: () => unknown): AppException {
  try {
    fn();
  } catch (error) {
    if (error instanceof AppException) return error;
    throw error;
  }
  throw new Error('expected a throw');
}

describe('normalizeIprMm', () => {
  it.each([
    ['0.3', '0.3', 30],
    ['0,3', '0.3', 30],
    ['.25', '0.25', 25],
    [' 0.30 ', '0.30', 30],
    ['1', '1', 100],
    ['1.0', '1.0', 100],
    ['00.5', '0.5', 50],
  ])('accepts %p as %p (%p hundredths)', (raw, value, hundredths) => {
    expect(normalizeIprMm(raw)).toEqual({ value, hundredths });
  });

  it.each([
    '',
    '0',
    '0.00',
    '1.01',
    '1.5',
    '0.125',
    '-0.2',
    'abc',
    '0.2mm',
    '0..2',
    '.',
  ])('refuses %p', (raw) => {
    expect(normalizeIprMm(raw)).toBeNull();
  });
});

describe('iprArchOf / iprStepLimit', () => {
  it('reads the arch from the FDI quadrant', () => {
    expect([11, 18, 21, 28].map(iprArchOf)).toEqual([
      'upper',
      'upper',
      'upper',
      'upper',
    ]);
    expect([31, 38, 41, 48].map(iprArchOf)).toEqual([
      'lower',
      'lower',
      'lower',
      'lower',
    ]);
  });

  it("bounds a step by the plan's aligner count for the contact's arch", () => {
    const plan = { totalUpperAligners: 20, totalLowerAligners: 14 };
    expect(iprStepLimit(plan, 'upper')).toBe(20);
    expect(iprStepLimit(plan, 'lower')).toBe(14);
  });

  it('falls back to 1..99 while the count is unknown (or 0)', () => {
    const plan = { totalUpperAligners: null, totalLowerAligners: 0 };
    expect(iprStepLimit(plan, 'upper')).toBe(IPR_STEP_FALLBACK_MAX);
    expect(iprStepLimit(plan, 'lower')).toBe(IPR_STEP_FALLBACK_MAX);
    expect(IPR_STEP_FALLBACK_MAX).toBe(99);
  });
});

describe('assertIprContact', () => {
  it.each([
    [12, 11],
    [11, 21],
    [21, 11],
    [41, 31],
    [32, 33],
    [44, 43],
  ])('accepts %p|%p', (a, b) => {
    expect(() => assertIprContact(a, b)).not.toThrow();
  });

  it.each([
    [11, 11],
    [11, 13],
    [18, 21],
    [11, 41],
    [28, 31],
  ])('refuses %p|%p with IPR_CONTACT_INVALID', (a, b) => {
    const error = thrown(() => assertIprContact(a, b));
    expect(error.statusCode).toBe(400);
    expect(error.errorCode).toBe(IPR_ERROR.CONTACT_INVALID);
  });
});

describe('validateIprEntries', () => {
  const context = { stepLimit: 20, existing: [] };

  it('normalises the amounts and keeps the steps (the owner example 12|11)', () => {
    expect(
      validateIprEntries(
        [
          { step: 12, value: '0,3' },
          { step: 19, value: '0.1' },
        ],
        context,
      ),
    ).toEqual([
      { step: 12, value: '0.3', note: null },
      { step: 19, value: '0.1', note: null },
    ]);
  });

  it('accepts an empty list (the contact is cleared)', () => {
    expect(validateIprEntries([], context)).toEqual([]);
  });

  it('refuses a step out of 1..limit, with the limit in the details', () => {
    for (const step of [0, 21, 2.5]) {
      const error = thrown(() =>
        validateIprEntries([{ step, value: '0.2' }], context),
      );
      expect(error.errorCode).toBe(IPR_ERROR.STEP_OUT_OF_RANGE);
      expect(error.details).toEqual({ max: 20, step });
    }
  });

  it('keeps a step the contact already holds unchanged, even past the limit', () => {
    const existing = [{ step: 24, value: '0.2', note: null }];
    // Saving another entry of the contact must not fail on the old row…
    expect(
      validateIprEntries(
        [
          { step: 24, value: '0.2' },
          { step: 3, value: '0.1' },
        ],
        { stepLimit: 20, existing },
      ),
    ).toEqual([
      { step: 24, value: '0.2', note: null },
      { step: 3, value: '0.1', note: null },
    ]);
    // …but a changed amount, or a new step past the limit, is refused.
    for (const entry of [
      { step: 24, value: '0.3' },
      { step: 25, value: '0.2' },
    ]) {
      const error = thrown(() =>
        validateIprEntries([entry], { stepLimit: 20, existing }),
      );
      expect(error.errorCode).toBe(IPR_ERROR.STEP_OUT_OF_RANGE);
    }
  });

  it('refuses the same step twice on one contact', () => {
    const error = thrown(() =>
      validateIprEntries(
        [
          { step: 6, value: '0.2' },
          { step: 6, value: '0.1' },
        ],
        context,
      ),
    );
    expect(error.errorCode).toBe(IPR_ERROR.STEP_DUPLICATE);
    expect(error.details).toEqual({ step: 6 });
  });

  it('refuses a second entry without a step', () => {
    const error = thrown(() =>
      validateIprEntries(
        [{ step: null, value: '0.2' }, { value: '0.1' }],
        context,
      ),
    );
    expect(error.errorCode).toBe(IPR_ERROR.UNSTAGED_DUPLICATE);
  });

  it('refuses an amount outside 0 < mm ≤ 1 or with three decimals', () => {
    for (const value of ['0', '1.2', '0.125', 'x']) {
      const error = thrown(() =>
        validateIprEntries([{ step: 3, value }], context),
      );
      expect(error.errorCode).toBe(IPR_ERROR.VALUE_INVALID);
    }
  });

  it('keeps an unchanged legacy row verbatim, even with a pre-rules amount', () => {
    const existing = [{ step: null, value: '0', note: ' S5 ' }];
    expect(
      validateIprEntries(
        [
          { step: null, value: '0', note: 'S5' },
          { step: 5, value: '0.2' },
        ],
        { stepLimit: 20, existing },
      ),
    ).toEqual([
      { step: null, value: '0', note: 'S5' },
      { step: 5, value: '0.2', note: null },
    ]);
  });

  it('checks a step-less entry that differs from the legacy row like any other', () => {
    const existing = [{ step: null, value: '0', note: 'S5' }];
    const error = thrown(() =>
      validateIprEntries([{ step: null, value: '0', note: 'S6' }], {
        stepLimit: 20,
        existing,
      }),
    );
    expect(error.errorCode).toBe(IPR_ERROR.VALUE_INVALID);
  });

  it('turns a blank note into null', () => {
    expect(
      validateIprEntries([{ step: null, value: '0.2', note: '   ' }], context),
    ).toEqual([{ step: null, value: '0.2', note: null }]);
  });
});

describe('assertTotalsCoverIprSteps', () => {
  const rows = [
    { fromTooth: 13, step: 12 },
    { fromTooth: 22, step: 18 },
    { fromTooth: 22, step: null },
    { fromTooth: 33, step: 9 },
  ];

  it('accepts totals at or above the highest step of their arch', () => {
    expect(() =>
      assertTotalsCoverIprSteps(
        { totalUpperAligners: 18, totalLowerAligners: 9 },
        rows,
      ),
    ).not.toThrow();
  });

  it('ignores the totals that are not being changed', () => {
    expect(() =>
      assertTotalsCoverIprSteps({ totalLowerAligners: 30 }, rows),
    ).not.toThrow();
    expect(() =>
      assertTotalsCoverIprSteps({ totalUpperAligners: null }, rows),
    ).not.toThrow();
  });

  it('refuses a total below a step, naming the arch and the step', () => {
    const upper = thrown(() =>
      assertTotalsCoverIprSteps({ totalUpperAligners: 17 }, rows),
    );
    expect(upper.errorCode).toBe(IPR_ERROR.STEPS_ABOVE_TOTAL);
    expect(upper.details).toEqual({ arch: 'upper', step: 18, total: 17 });
    const lower = thrown(() =>
      assertTotalsCoverIprSteps(
        { totalUpperAligners: 20, totalLowerAligners: 8 },
        rows,
      ),
    );
    expect(lower.details).toEqual({ arch: 'lower', step: 9, total: 8 });
  });
});
