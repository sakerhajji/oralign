import { type ArgumentMetadata, ValidationPipe } from '@nestjs/common';
import { UpsertCompanyBillingSettingsDto } from './company-billing-settings.dto';
import { MAX_PRICE_HT } from '../../common/billing/money-limits';
import { CHARGE_HT_RANGE } from '../../orders/supplemental/supplemental.constants';

/** The global pipe exactly as main.ts configures it. */
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});
const body: ArgumentMetadata = {
  type: 'body',
  metatype: UpsertCompanyBillingSettingsDto,
};
const upsert = (fields: Record<string, unknown>) =>
  pipe.transform(fields, body) as Promise<UpsertCompanyBillingSettingsDto>;

const badRequest = { status: 400 };

/** Every settings price a payment is built from (HT tariffs, the stamp). */
const PRICES = [
  'defaultTreatmentFee',
  'cbctSupplementFee',
  'stampDuty',
  'refinementTwoArchesFee',
  'refinementSingleArchFee',
  'replacementAlignerFee',
  'retainersFee',
  'transferTemplateFee',
] as const;

/**
 * The HT tariffs are priced TVA included at payment, plus the stamp: an
 * uncapped one (a mistyped 900000000) overflowed Decimal(12,3) on every
 * fee payment (a 500). They share the supplemental price ceiling.
 */
describe('UpsertCompanyBillingSettingsDto — settings prices are capped', () => {
  it('one ceiling for the tariffs and the supplemental price, with room for TVA at 100 % and the stamp', () => {
    expect(MAX_PRICE_HT).toBe(1_000_000);
    expect(CHARGE_HT_RANGE.max).toBe(MAX_PRICE_HT);
    // Fee + CBCT, TVA at 100 %, plus a stamp at the ceiling.
    expect(MAX_PRICE_HT * 2 * 2 + MAX_PRICE_HT).toBeLessThan(999_999_999.999);
  });

  it.each(PRICES)('%s accepts 0, 1000000 and 3 decimals', async (field) => {
    await expect(upsert({ [field]: 0 })).resolves.toMatchObject({
      [field]: 0,
    });
    await expect(upsert({ [field]: 1_000_000 })).resolves.toMatchObject({
      [field]: 1_000_000,
    });
    await expect(upsert({ [field]: '417.125' })).resolves.toMatchObject({
      [field]: 417.125,
    });
  });

  it.each(PRICES)(
    '%s refuses 1000000.001, 900000000 and 999999999.999 with a 400',
    async (field) => {
      await expect(upsert({ [field]: 1_000_000.001 })).rejects.toMatchObject(
        badRequest,
      );
      await expect(upsert({ [field]: 900_000_000 })).rejects.toMatchObject(
        badRequest,
      );
      await expect(upsert({ [field]: '999999999.999' })).rejects.toMatchObject(
        badRequest,
      );
    },
  );

  it.each(PRICES)(
    '%s refuses a 4th decimal, a negative value and a non-number',
    async (field) => {
      await expect(upsert({ [field]: 1.0005 })).rejects.toMatchObject(
        badRequest,
      );
      await expect(upsert({ [field]: -1 })).rejects.toMatchObject(badRequest);
      await expect(upsert({ [field]: 'abc' })).rejects.toMatchObject(
        badRequest,
      );
    },
  );

  it('the retenue threshold is a comparison base, never paid: it keeps the column ceiling', async () => {
    await expect(
      upsert({ withholdingThreshold: 900_000_000 }),
    ).resolves.toMatchObject({ withholdingThreshold: 900_000_000 });
  });
});
