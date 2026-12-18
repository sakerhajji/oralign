// Run: node --test src/lib/orders/order-scan.test.mjs
// (Node >= 22.18 strips the TypeScript types of the imported module.)
//
// The order sheet's QR code holds the order's address in the app. A phone
// opens it; a USB reader types it into the Orders page, sometimes through
// a French AZERTY layout that turns `https://` into `httpsM!!`.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ScanBuffer,
  orderIdFromScan,
  productionPathForOrderPage,
} from './order-scan.ts';

const ID = '0d578c49-84d1-4200-9cfa-79d67af572f6';
const LINK = `https://oralign.com.tn/dashboard/orders/${ID}`;

/** What a US-layout reader types on a French AZERTY PC. */
const US_TO_AZERTY = {
  1: '&', 2: 'é', 3: '"', 4: "'", 5: '(', 6: '-', 7: 'è', 8: '_', 9: 'ç',
  0: 'à', '-': ')', a: 'q', q: 'a', z: 'w', w: 'z', m: ',', ':': 'M',
  '/': '!', '.': ':',
};
const azerty = (text) =>
  [...text].map((ch) => US_TO_AZERTY[ch] ?? ch).join('');

describe('orderIdFromScan', () => {
  it('reads the link of the sheet', () => {
    assert.equal(orderIdFromScan(LINK), ID);
    assert.equal(orderIdFromScan(`http://127.0.0.1:3000/dashboard/orders/${ID}`), ID);
  });

  it('reads the bare id, whatever its case', () => {
    assert.equal(orderIdFromScan(` ${ID.toUpperCase()} `), ID);
  });

  it('reads the link typed through an AZERTY layout', () => {
    const typed = azerty(LINK);
    assert.equal(typed.startsWith('httpsM!!'), true);
    assert.equal(orderIdFromScan(typed), ID);
  });

  it('a search is not a scan', () => {
    for (const text of [
      '',
      'Ameni ben chaabane',
      'Ameni_ben_chaabane_20261210',
      'Dr. Nour',
      ID.slice(0, 35), // a scan still being typed
      `https://oralign.com.tn/dashboard/patients/${ID}x`,
    ]) {
      assert.equal(orderIdFromScan(text), null, text);
    }
  });

  it('only a whole id counts', () => {
    assert.equal(orderIdFromScan(`/orders/${ID}0`), null);
  });
});

describe('productionPathForOrderPage', () => {
  it("a technician's order page becomes the production sheet", () => {
    assert.equal(
      productionPathForOrderPage(`/dashboard/orders/${ID}`),
      `/dashboard/production/${ID}`,
    );
    assert.equal(
      productionPathForOrderPage(`/dashboard/orders/${ID}/`),
      `/dashboard/production/${ID}`,
    );
  });

  it('any other page: none', () => {
    assert.equal(productionPathForOrderPage('/dashboard/orders'), null);
    assert.equal(productionPathForOrderPage(`/dashboard/orders/${ID}/edit`), null);
    assert.equal(productionPathForOrderPage(`/dashboard/patients/${ID}`), null);
  });
});

describe('ScanBuffer', () => {
  const type = (buffer, text, start, step) =>
    [...text].map((key, i) => buffer.push(key, start + i * step));

  it('a reader typing fast: the id when the last key lands', () => {
    const buffer = new ScanBuffer();
    const results = type(buffer, LINK, 1000, 8);
    assert.equal(results.at(-1), ID);
    assert.equal(results.slice(0, -1).every((r) => r === null), true);
  });

  it('also through an AZERTY layout, and with Enter at the end', () => {
    const buffer = new ScanBuffer();
    const typed = azerty(LINK);
    const results = type(buffer, typed, 0, 5);
    assert.equal(results.at(-1), ID);
    assert.equal(buffer.push('Enter', typed.length * 5), null);
  });

  it('a person typing slowly never makes a scan', () => {
    const buffer = new ScanBuffer();
    const results = type(buffer, LINK, 0, 150);
    assert.equal(results.every((r) => r === null), true);
  });

  it('a pause starts a new reading', () => {
    const buffer = new ScanBuffer();
    type(buffer, 'garbage', 0, 5);
    const results = type(buffer, ID, 1000, 5);
    assert.equal(results.at(-1), ID);
  });

  it('modifier keys are ignored; a bare id is read on its last key', () => {
    const buffer = new ScanBuffer();
    let t = 0;
    let found = null;
    for (const key of ID.toUpperCase()) {
      buffer.push('Shift', (t += 2));
      found = buffer.push(key, (t += 2)) ?? found;
    }
    assert.equal(found, ID);
    assert.equal(buffer.push('Enter', (t += 2)), null);
  });

  it('Enter on an unfinished reading gives nothing', () => {
    const buffer = new ScanBuffer();
    type(buffer, ID.slice(0, 35), 0, 5);
    assert.equal(buffer.push('Enter', 200), null);
  });
});
