import { ProductionArch, ProductionEventType } from '@prisma/client';
import { buildDigestLines, renderDigestEmail } from './admin-digest.renderer';
import type { DigestEventRow } from './admin-digest.store';

const { upper, lower } = ProductionArch;

let seq = 0;
function row(over: Partial<DigestEventRow> = {}): DigestEventRow {
  seq += 1;
  return {
    id: `e-${seq}`,
    declarationId: 'd-1',
    type: ProductionEventType.aligner_thermoformed,
    arch: upper,
    stepFrom: 1,
    stepTo: 10,
    // 14:30 on the Tunis clock.
    performedAt: new Date('2026-11-28T13:30:00Z'),
    createdAt: new Date('2026-11-28T13:31:00Z'),
    createdByName: 'Amira',
    cancelledAt: null,
    ...over,
  };
}

describe('buildDigestLines', () => {
  it('the two rows of one declaration are ONE line, upper first', () => {
    const lines = buildDigestLines([
      row({ arch: lower, id: 'e-low' }),
      row({ arch: upper, id: 'e-up' }),
    ]);
    expect(lines).toEqual([
      {
        declarationId: 'd-1',
        act: ProductionEventType.aligner_thermoformed,
        arches: [upper, lower],
        stepFrom: 1,
        stepTo: 10,
        performedAt: new Date('2026-11-28T13:30:00Z'),
        technicianName: 'Amira',
      },
    ]);
  });

  it('a declaration with one arch cancelled keeps the live arch only; a cancelled row is ignored', () => {
    const lines = buildDigestLines([
      row({ arch: upper, cancelledAt: new Date('2026-11-28T13:40:00Z') }),
      row({ arch: lower }),
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0].arches).toEqual([lower]);
  });

  it('oldest act first: performedAt, then createdAt, then declarationId', () => {
    const lines = buildDigestLines([
      row({
        declarationId: 'd-late',
        performedAt: new Date('2026-11-28T14:00:00Z'),
      }),
      row({
        declarationId: 'd-b',
        createdAt: new Date('2026-11-28T13:35:00Z'),
      }),
      row({
        declarationId: 'd-c',
        createdAt: new Date('2026-11-28T13:32:00Z'),
      }),
      row({
        declarationId: 'd-a',
        createdAt: new Date('2026-11-28T13:35:00Z'),
      }),
    ]);
    expect(lines.map((line) => line.declarationId)).toEqual([
      'd-c',
      'd-a',
      'd-b',
      'd-late',
    ]);
  });

  it('nothing live: no line', () => {
    expect(
      buildDigestLines([
        row({ cancelledAt: new Date('2026-11-28T14:00:00Z') }),
      ]),
    ).toEqual([]);
  });
});

describe('renderDigestEmail', () => {
  const context = {
    adminName: 'Sami',
    orderCode: 'ORD-2026-0042',
    patientName: 'Foulen',
    caseSheetUrl: 'https://app.example/dashboard/production/o-1',
  };
  const lines = buildDigestLines([
    row({ declarationId: 'd-1', arch: upper }),
    row({ declarationId: 'd-1', arch: lower }),
    row({
      declarationId: 'd-2',
      type: ProductionEventType.aligner_cut,
      arch: lower,
      stepFrom: 5,
      stepTo: 5,
      performedAt: new Date('2026-11-28T13:36:00Z'),
      createdByName: null,
    }),
  ]);

  it('French: Tunis date and time, then act · arches · steps · technician', () => {
    expect(renderDigestEmail(lines, 'fr', context)).toEqual({
      ...context,
      acts: [
        {
          label: '28/11/2026 14:30',
          value: 'Aligneurs thermoformés · sup. + inf. · étapes 1–10 · Amira',
        },
        {
          label: '28/11/2026 14:36',
          value: 'Aligneurs découpés · inf. · étape 5 · Technicienne',
        },
      ],
    });
  });

  it('English, with the technician fallback', () => {
    expect(renderDigestEmail(lines, 'en', context).acts).toEqual([
      {
        label: '28/11/2026 14:30',
        value: 'Aligners thermoformed · upper + lower · steps 1–10 · Amira',
      },
      {
        label: '28/11/2026 14:36',
        value: 'Aligners cut · lower · step 5 · Technician',
      },
    ]);
  });
});
