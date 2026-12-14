import { OrderType, Prisma } from '@prisma/client';
import { studyDeductionHt, studyValueHt } from './study-deduction.rules';

const D = (v: string | number) => new Prisma.Decimal(v);
const initial = (
  studyFeeHt: Prisma.Decimal | null,
  cbctFeeAmount: Prisma.Decimal | null = null,
) => ({ orderType: OrderType.initial, studyFeeHt, cbctFeeAmount });

describe('studyValueHt — the study as priced when the case was submitted', () => {
  it('adds the CBCT supplement to the frozen fee', () => {
    expect(studyValueHt(initial(D(300), D(50)), 999).toFixed(3)).toBe(
      '350.000',
    );
  });

  it('ignores a later tariff change: the frozen fee wins', () => {
    expect(studyValueHt(initial(D(300)), 500).toFixed(3)).toBe('300.000');
  });

  it('a fee frozen at 0 stays 0 (only the CBCT counts)', () => {
    expect(studyValueHt(initial(D(0), D(50)), 300).toFixed(3)).toBe('50.000');
  });

  it('prices a case never frozen from the settings today', () => {
    expect(studyValueHt(initial(null, D(50)), 300).toFixed(3)).toBe('350.000');
  });

  it('a supplemental request is not a study', () => {
    const child = {
      orderType: OrderType.additional_aligners,
      studyFeeHt: D(300),
      cbctFeeAmount: D(50),
    };
    expect(studyValueHt(child, 300).toFixed(3)).toBe('0.000');
  });
});

describe('studyDeductionHt — what the pack quote takes off', () => {
  // The owner's table (2026-12-14), pack 2 000. The amount paid never
  // matters: an offered study is deducted at its initial value.
  it.each([
    ['standard study', 300, '1700.000'],
    ['study with CBCT', 350, '1650.000'],
    ['study offered', 300, '1700.000'],
    ['study and CBCT offered', 350, '1650.000'],
    ['study offered, CBCT paid', 350, '1650.000'],
  ])('%s: pack to pay 2 000 - %s', (_label, study, toPay) => {
    const deduction = studyDeductionHt(study, 2000);
    expect(D(2000).minus(deduction).toFixed(3)).toBe(toPay);
  });

  it('is capped at the pack, so the pack never goes below 0', () => {
    expect(studyDeductionHt(350, 200).toFixed(3)).toBe('200.000');
  });

  it('reads blanks and negatives as 0', () => {
    expect(studyDeductionHt(null, 2000).toFixed(3)).toBe('0.000');
    expect(studyDeductionHt(-10, 2000).toFixed(3)).toBe('0.000');
  });
});
