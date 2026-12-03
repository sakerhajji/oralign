import { ProductionArch, ProductionEventType } from '@prisma/client';
import {
  ACT_LABEL,
  archesLabel,
  stepsLabel,
  technicianLabel,
  tunisClock,
} from './admin-act.words';

const { upper, lower } = ProductionArch;

describe('admin-act.words', () => {
  it('ACT_LABEL words every ProductionEventType in both languages', () => {
    for (const type of Object.values(ProductionEventType)) {
      expect(ACT_LABEL[type].fr).toMatch(/\S/);
      expect(ACT_LABEL[type].en).toMatch(/\S/);
    }
    expect(ACT_LABEL.aligner_thermoformed).toEqual({
      en: 'Aligners thermoformed',
      fr: 'Aligneurs thermoformés',
    });
  });

  it('archesLabel: upper first whatever the input order, each arch once', () => {
    expect(archesLabel([upper, lower], 'fr')).toBe('sup. + inf.');
    expect(archesLabel([lower, upper], 'fr')).toBe('sup. + inf.');
    expect(archesLabel([lower, upper, lower], 'en')).toBe('upper + lower');
    expect(archesLabel([upper], 'fr')).toBe('sup.');
    expect(archesLabel([lower], 'fr')).toBe('inf.');
    expect(archesLabel([upper], 'en')).toBe('upper');
    expect(archesLabel([lower], 'en')).toBe('lower');
  });

  it('stepsLabel: one step, or a range with an en dash', () => {
    expect(stepsLabel(5, 5, 'fr')).toBe('étape 5');
    expect(stepsLabel(5, 5, 'en')).toBe('step 5');
    expect(stepsLabel(1, 10, 'fr')).toBe('étapes 1–10');
    expect(stepsLabel(1, 10, 'en')).toBe('steps 1–10');
  });

  it('tunisClock: DD/MM/YYYY and HH:mm on the Africa/Tunis clock (UTC+1)', () => {
    expect(tunisClock(new Date('2026-11-28T13:30:00Z'))).toEqual({
      day: '28/11/2026',
      time: '14:30',
    });
    // 23:30 UTC is already the next day in Tunis.
    expect(tunisClock(new Date('2026-11-28T23:30:00Z'))).toEqual({
      day: '29/11/2026',
      time: '00:30',
    });
  });

  it('technicianLabel: the trimmed snapshot, else the role', () => {
    expect(technicianLabel('  Amira Ben Ali ', 'fr')).toBe('Amira Ben Ali');
    expect(technicianLabel(null, 'fr')).toBe('Technicienne');
    expect(technicianLabel(undefined, 'en')).toBe('Technician');
    expect(technicianLabel('   ', 'en')).toBe('Technician');
  });
});
