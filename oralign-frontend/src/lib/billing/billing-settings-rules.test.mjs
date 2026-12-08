// Run: node --test src/lib/billing/billing-settings-rules.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The billing settings form's parsing (mirrors the backend DTO limits) and
// its rules fields (the fiscal and rollout settings the server journals).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  BILLING_RULE_FIELDS,
  billingRuleChanges,
  billingRuleKind,
  inactivityRuleChanged,
  isActivation,
  isBillingRuleField,
  MAX_AMOUNT,
  MAX_CHARGE_HT,
  MAX_PRICE_HT,
  parseAmount,
  parseChargeHt,
  parseInactivityMonths,
  parseNextNumber,
  parsePrice,
  parseRate,
  parseSettingsAmounts,
  parseWithholdingRate,
  readRuleValue,
  SETTINGS_PRICE_FIELDS,
} from './billing-settings-rules.ts';
import { settingsDeskDomainDict } from '../i18n/dict.settings-desk-domain.ts';

describe('parsing', () => {
  it('reads amounts with up to 3 decimals, comma or point', () => {
    assert.equal(parseAmount('1000'), 1000);
    assert.equal(parseAmount(' 1000,5 '), 1000.5);
    assert.equal(parseAmount('0.001'), 0.001);
    assert.equal(parseAmount('1000.0001'), null);
    assert.equal(parseAmount('-1'), null);
    assert.equal(parseAmount(''), null);
    assert.equal(parseAmount('1e3'), null);
    assert.equal(parseAmount('1000000000'), null);
  });

  it('bounds the TVA rate to 100 and the retenue rate to 99.99 (2 decimals)', () => {
    assert.equal(parseRate('19'), 19);
    assert.equal(parseRate('100.5'), null);
    // The TVA rate keeps up to 3 decimals, comma or point (D.3 task 6).
    assert.equal(parseRate('7,5'), 7.5);
    assert.equal(parseRate('12.555'), 12.555);
    assert.equal(parseRate('12.5555'), null);
    assert.equal(parseWithholdingRate('1,5'), 1.5);
    assert.equal(parseWithholdingRate('99.99'), 99.99);
    assert.equal(parseWithholdingRate('100'), null);
    assert.equal(parseWithholdingRate('1.555'), null);
  });

  it('reads the inactivity period as whole months from 1 to 24', () => {
    assert.equal(parseInactivityMonths('6'), 6);
    assert.equal(parseInactivityMonths(' 24 '), 24);
    assert.equal(parseInactivityMonths('0'), null);
    assert.equal(parseInactivityMonths('25'), null);
    assert.equal(parseInactivityMonths('6.5'), null);
    assert.equal(parseInactivityMonths(''), null);
  });

  it('reads the next quote number as a whole number of 1 or more', () => {
    assert.equal(parseNextNumber('12'), 12);
    assert.equal(parseNextNumber('0'), null);
    assert.equal(parseNextNumber('1.5'), null);
  });
});

describe('billingRuleChanges', () => {
  const saved = {
    withholdingEnabled: false,
    withholdingRate: 1,
    withholdingThreshold: 1000,
    stampDuty: 1,
    defaultTvaRate: 19,
    inactivityRuleEnabled: false,
    inactivityMonths: 6,
    draftReminderEnabled: true,
  };

  it('lists the moved fields in display order', () => {
    const changes = billingRuleChanges(saved, {
      ...saved,
      inactivityMonths: 12,
      withholdingEnabled: true,
      withholdingThreshold: 1500,
    });
    assert.deepEqual(changes, [
      { field: 'withholdingEnabled', before: false, after: true },
      { field: 'withholdingThreshold', before: 1000, after: 1500 },
      { field: 'inactivityMonths', before: 6, after: 12 },
    ]);
  });

  it('compares amounts in millimes (no float noise)', () => {
    assert.deepEqual(billingRuleChanges({ ...saved, stampDuty: 0.1 + 0.2 }, { ...saved, stampDuty: 0.3 }), []);
    assert.equal(billingRuleChanges(saved, { ...saved, stampDuty: 1.001 }).length, 1);
  });

  it('treats a field the saved row lacks as a change from null', () => {
    const older = { ...saved };
    delete older.withholdingEnabled;
    assert.deepEqual(billingRuleChanges(older, saved), [
      { field: 'withholdingEnabled', before: null, after: false },
    ]);
  });

  it('lists the draft reminders switch last, both ways', () => {
    assert.deepEqual(billingRuleChanges(saved, { ...saved, draftReminderEnabled: false }), [
      { field: 'draftReminderEnabled', before: true, after: false },
    ]);
    const off = { ...saved, draftReminderEnabled: false };
    assert.deepEqual(billingRuleChanges(off, { ...off, inactivityRuleEnabled: true, draftReminderEnabled: true }), [
      { field: 'inactivityRuleEnabled', before: false, after: true },
      { field: 'draftReminderEnabled', before: false, after: true },
    ]);
  });

  it('has nothing to confirm before the settings exist', () => {
    assert.deepEqual(billingRuleChanges(null, saved), []);
  });

  it('tells a switch turned on', () => {
    assert.equal(isActivation({ field: 'withholdingEnabled', before: false, after: true }), true);
    assert.equal(isActivation({ field: 'inactivityRuleEnabled', before: null, after: true }), true);
    assert.equal(isActivation({ field: 'withholdingEnabled', before: true, after: false }), false);
    assert.equal(isActivation({ field: 'inactivityMonths', before: 6, after: 12 }), false);
    assert.equal(isActivation({ field: 'draftReminderEnabled', before: false, after: true }), true);
    assert.equal(isActivation({ field: 'draftReminderEnabled', before: true, after: false }), false);
  });
});

describe('rules values', () => {
  it('knows every journaled field and how it reads', () => {
    assert.equal(BILLING_RULE_FIELDS.length, 8);
    assert.equal(BILLING_RULE_FIELDS.at(-1), 'draftReminderEnabled');
    assert.equal(billingRuleKind('draftReminderEnabled'), 'switch');
    assert.equal(billingRuleKind('withholdingThreshold'), 'amount');
    assert.equal(billingRuleKind('withholdingRate'), 'percent');
    assert.equal(billingRuleKind('inactivityMonths'), 'months');
    assert.equal(billingRuleKind('inactivityRuleEnabled'), 'switch');
    assert.equal(isBillingRuleField('stampDuty'), true);
    assert.equal(isBillingRuleField('companyName'), false);
  });

  it('reads the journal values the API returns', () => {
    assert.equal(readRuleValue('1000.000'), 1000);
    assert.equal(readRuleValue('1.50'), 1.5);
    assert.equal(readRuleValue(6), 6);
    assert.equal(readRuleValue(true), true);
    assert.equal(readRuleValue(null), null);
    assert.equal(readRuleValue(''), null);
    assert.equal(readRuleValue('abc'), null);
    assert.equal(readRuleValue({}), null);
  });
});

describe('parseChargeHt', () => {
  // A paid request's HT price becomes TTC + stamp at payment, written to
  // Decimal(12,3) columns: the field caps it at a business ceiling (the
  // backend's CHARGE_HT_RANGE.max) so that sum always fits.
  it('accepts a price above 0 up to the ceiling', () => {
    assert.equal(MAX_CHARGE_HT, 1_000_000);
    assert.equal(parseChargeHt('1000000'), 1_000_000);
    assert.equal(parseChargeHt('360'), 360);
    assert.equal(parseChargeHt('142,5'), 142.5);
    assert.equal(parseChargeHt('0,001'), 0.001);
  });

  it('refuses a price over the ceiling, 0, or malformed', () => {
    // The typo of 900.000 typed 900000000: 1 071 000 001 TTC would not fit.
    assert.equal(parseChargeHt('900000000'), null);
    assert.equal(parseChargeHt('1000000.001'), null);
    assert.equal(parseChargeHt('0'), null);
    assert.equal(parseChargeHt(''), null);
    assert.equal(parseChargeHt('12.3456'), null);
  });

  it('keeps the TTC and stamp of the highest price inside Decimal(12,3)', () => {
    // TVA up to 100 % (parseRate) and a generous stamp.
    const ttc = MAX_CHARGE_HT * 2 + 1_000;
    assert.ok(ttc <= 999_999_999.999);
  });
});

describe('settings prices (backend MAX_PRICE_HT)', () => {
  // The backend DTO caps the 8 settings prices at MAX_PRICE_HT
  // (common/billing/money-limits.ts) and answers 400 above it, in English:
  // the form refuses them on the field first.
  const FIELDS = {
    defaultTreatmentFee: '300',
    stampDuty: '1',
    withholdingThreshold: '1000',
    cbctSupplementFee: '50',
    refinementTwoArchesFee: '0',
    refinementSingleArchFee: '0',
    replacementAlignerFee: '0',
    transferTemplateFee: '30',
    retainersFee: '0',
  };

  it('is the paid-request ceiling, 1 000 000', () => {
    assert.equal(MAX_PRICE_HT, 1_000_000);
    assert.equal(MAX_CHARGE_HT, MAX_PRICE_HT);
  });

  it('parsePrice accepts 0 up to the ceiling, 3 decimals at most', () => {
    assert.equal(parsePrice('0'), 0);
    assert.equal(parsePrice('300'), 300);
    assert.equal(parsePrice(' 1000000 '), 1_000_000);
    assert.equal(parsePrice('999999,999'), 999_999.999);
    assert.equal(parsePrice('1000000.001'), null);
    assert.equal(parsePrice('2000000'), null);
    assert.equal(parsePrice('900000000'), null);
    assert.equal(parsePrice('12.3456'), null);
    assert.equal(parsePrice('-1'), null);
    assert.equal(parsePrice(''), null);
  });

  it('caps exactly the 8 prices, never the retenue threshold', () => {
    assert.deepEqual([...SETTINGS_PRICE_FIELDS].sort(), [
      'cbctSupplementFee',
      'defaultTreatmentFee',
      'refinementSingleArchFee',
      'refinementTwoArchesFee',
      'replacementAlignerFee',
      'retainersFee',
      'stampDuty',
      'transferTemplateFee',
    ]);
    assert.ok(!SETTINGS_PRICE_FIELDS.includes('withholdingThreshold'));
  });

  it('refuses each price over the ceiling with the price error', () => {
    for (const key of SETTINGS_PRICE_FIELDS) {
      const { values, errors } = parseSettingsAmounts({ ...FIELDS, [key]: '2000000' }, true);
      assert.equal(errors[key], 'price', key);
      assert.equal(values[key], undefined, key);
      assert.deepEqual(Object.keys(errors), [key], key);
      const atCeiling = parseSettingsAmounts({ ...FIELDS, [key]: '1000000' }, true);
      assert.equal(atCeiling.values[key], 1_000_000, key);
      assert.deepEqual(atCeiling.errors, {}, key);
    }
  });

  it('keeps the retenue threshold up to the Decimal(12,3) bound', () => {
    const big = parseSettingsAmounts({ ...FIELDS, withholdingThreshold: '900000000' }, true);
    assert.equal(big.values.withholdingThreshold, 900_000_000);
    assert.deepEqual(big.errors, {});
    const top = parseSettingsAmounts({ ...FIELDS, withholdingThreshold: String(MAX_AMOUNT) }, true);
    assert.equal(top.values.withholdingThreshold, MAX_AMOUNT);
    const bad = parseSettingsAmounts({ ...FIELDS, withholdingThreshold: '1000000000' }, true);
    assert.equal(bad.errors.withholdingThreshold, 'amount');
  });

  it('reads the valid amounts as numbers', () => {
    const { values, errors } = parseSettingsAmounts(FIELDS, true);
    assert.deepEqual(errors, {});
    assert.equal(values.defaultTreatmentFee, 300);
    assert.equal(values.stampDuty, 1);
    assert.equal(values.withholdingThreshold, 1000);
    assert.equal(values.transferTemplateFee, 30);
  });

  it('never blocks the save on a disabled CBCT supplement', () => {
    const off = parseSettingsAmounts({ ...FIELDS, cbctSupplementFee: '2000000' }, false);
    assert.deepEqual(off.errors, {});
    assert.equal(off.values.cbctSupplementFee, undefined);
    const on = parseSettingsAmounts({ ...FIELDS, cbctSupplementFee: '2000000' }, true);
    assert.equal(on.errors.cbctSupplementFee, 'price');
  });

  it('names the ceiling in the field error, in French and English', () => {
    const leaf = settingsDeskDomainDict.settingsDesk.billing.invalidPrice;
    assert.deepEqual(Object.keys(leaf).sort(), ['en', 'fr']);
    assert.equal(leaf.fr, 'Saisissez un montant de 0 à {max} (3 décimales au plus).');
    assert.equal(leaf.en, 'Enter an amount from 0 to {max} (up to 3 decimals).');
  });

  it('the settings form parses its amounts here and fills {max} with the ceiling', () => {
    const form = readFileSync(
      new URL('../../components/billing/company-billing-settings-form.tsx', import.meta.url),
      'utf8',
    );
    assert.match(form, /parseSettingsAmounts\(fields, fields\.cbctSupplementEnabled\)/);
    assert.match(form, /price: 'settingsDesk\.billing\.invalidPrice'/);
    assert.match(form, /max: formatAmount\(MAX_PRICE_HT, \{ fractionDigits: 0 \}\)/);
    assert.doesNotMatch(form, /parseAmount\(/);
  });
});

describe('inactivityRuleChanged', () => {
  const rule = (inactivityRuleEnabled, inactivityMonths) => ({
    inactivityRuleEnabled,
    inactivityMonths,
  });

  it('sees the switch or the period moving', () => {
    assert.equal(inactivityRuleChanged(rule(false, 6), rule(true, 6)), true);
    assert.equal(inactivityRuleChanged(rule(true, 6), rule(true, 3)), true);
    assert.equal(inactivityRuleChanged(rule(true, 6), rule(false, 6)), true);
  });

  it('ignores a save that leaves the rule as it was', () => {
    // A retenue or stamp change must not refetch the users desk.
    assert.equal(inactivityRuleChanged(rule(true, 6), rule(true, 6)), false);
    assert.equal(inactivityRuleChanged(rule(undefined, 6), rule(false, 6)), false);
  });

  it('counts unknown previous settings as a change', () => {
    assert.equal(inactivityRuleChanged(null, rule(false, 6)), true);
    assert.equal(inactivityRuleChanged(undefined, rule(false, 6)), true);
  });
});
