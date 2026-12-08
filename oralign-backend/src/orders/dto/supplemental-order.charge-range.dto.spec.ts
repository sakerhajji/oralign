import { type ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import {
  SupplementalCoverageStatus,
  SupplementalReviewStatus,
} from '@prisma/client';
import {
  ReviewSupplementalOrderDto,
  SetSupplementalChargeDto,
} from './supplemental-order.dto';
import { CHARGE_HT_RANGE } from '../supplemental/supplemental.constants';

/** The global pipe exactly as main.ts configures it. */
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});
const body = (metatype: ArgumentMetadata['metatype']): ArgumentMetadata => ({
  type: 'body',
  metatype,
});
const setCharge = (chargeHt: unknown) =>
  pipe.transform(
    { chargeHt },
    body(SetSupplementalChargeDto),
  ) as Promise<SetSupplementalChargeDto>;
const review = (chargeHt: unknown) =>
  pipe.transform(
    {
      decision: SupplementalReviewStatus.approved,
      coverageStatus: SupplementalCoverageStatus.chargeable,
      chargeHt,
    },
    body(ReviewSupplementalOrderDto),
  ) as Promise<ReviewSupplementalOrderDto>;

const badRequest = { status: 400 };

/**
 * The HT price is capped at a business ceiling so the TTC the doctor pays
 * (+ TVA up to 100 %, + the stamp) always fits Decimal(12,3): a mistyped
 * 900000000 is refused at the door, never a numeric overflow (500) when
 * the doctor pays.
 */
describe('chargeHt ceiling (PUT …/charge and the review approval)', () => {
  it('the ceiling leaves room for TVA at 100 % plus the stamp in Decimal(12,3)', () => {
    expect(CHARGE_HT_RANGE.max).toBe(1_000_000);
    expect(CHARGE_HT_RANGE.max * 2 + 1000).toBeLessThan(999_999_999.999);
  });

  it.each([
    ['setCharge', setCharge],
    ['review', review],
  ] as const)('%s accepts 1000000 and 0.001', async (_label, parse) => {
    await expect(parse(1_000_000)).resolves.toMatchObject({
      chargeHt: 1_000_000,
    });
    await expect(parse('0.001')).resolves.toMatchObject({ chargeHt: 0.001 });
  });

  it.each([
    ['setCharge', setCharge],
    ['review', review],
  ] as const)(
    '%s refuses 1000000.001, 900000000 and 999999999.999 with a 400',
    async (_label, parse) => {
      await expect(parse(1_000_000.001)).rejects.toMatchObject(badRequest);
      await expect(parse(900_000_000)).rejects.toMatchObject(badRequest);
      await expect(parse('999999999.999')).rejects.toMatchObject(badRequest);
    },
  );
});
