import {
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import { ReplaceTreatmentPlanIprContactDto } from './treatment-plan-ipr.dto';

// The app's global pipe (main.ts): implicit conversion must not turn a
// null step into 0, and unknown keys are refused.
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: true },
});
const meta: ArgumentMetadata = {
  type: 'body',
  metatype: ReplaceTreatmentPlanIprContactDto,
};
const parse = (body: unknown) =>
  pipe.transform(body, meta) as Promise<ReplaceTreatmentPlanIprContactDto>;

describe('ReplaceTreatmentPlanIprContactDto', () => {
  it('keeps steps, a null step and the legacy note', async () => {
    const dto = await parse({
      entries: [
        { step: 12, value: '0.3' },
        { step: null, value: '0', note: 'S5' },
        { value: '0.1' },
      ],
    });
    expect(dto.entries.map((e) => [e.step, e.value, e.note])).toEqual([
      [12, '0.3', undefined],
      [null, '0', 'S5'],
      [undefined, '0.1', undefined],
    ]);
  });

  it('reads a numeric amount as its text (the rules check it next)', async () => {
    const dto = await parse({ entries: [{ step: 2, value: 0.2 }] });
    expect(dto.entries[0].value).toBe('0.2');
  });

  it('accepts an empty list (clears the contact)', async () => {
    await expect(parse({ entries: [] })).resolves.toEqual({ entries: [] });
  });

  it.each([
    ['a step below 1', { entries: [{ step: 0, value: '0.2' }] }],
    ['a fractional step', { entries: [{ step: 2.5, value: '0.2' }] }],
    ['an unknown key', { entries: [{ step: 2, value: '0.2', side: 'm' }] }],
    ['no list', {}],
    [
      'too many entries',
      {
        entries: Array.from({ length: 31 }, (_, i) => ({
          step: i + 1,
          value: '0.1',
        })),
      },
    ],
  ])('refuses %s', async (_label, body) => {
    await expect(parse(body)).rejects.toBeInstanceOf(BadRequestException);
  });
});
