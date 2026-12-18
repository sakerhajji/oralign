/**
 * The QR code printed on the order sheet holds the order's address in the
 * app: `https://<site>/dashboard/orders/<uuid>`. A phone camera simply
 * opens it; a USB barcode reader TYPES it, like a keyboard, into whatever
 * has the focus. This module reads an order id out of what was typed.
 *
 * Keyboard-wedge readers are set to a US layout by default. On a French
 * AZERTY PC each key lands on the AZERTY character of the same position:
 * `https://` arrives as `httpsM!!`, the digits as `&é"'(-è_çà`, `a` as `q`.
 * The reading tries the text as typed first, then with the AZERTY
 * positions put back.
 *
 * Pure (no `@/` imports): `node --test` loads it directly.
 */

const UUID =
  '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
/** The order's page: `/orders/<uuid>`, anywhere in the text. */
const ORDER_LINK = new RegExp(`/orders/(${UUID})(?![0-9a-f])`, 'i');
/** Or the bare id alone. */
const BARE_ID = new RegExp(`^\\s*(${UUID})\\s*$`, 'i');

/**
 * The AZERTY character produced by a US-layout key → the US character
 * the reader meant. Only the characters of a link and of an id matter.
 */
const AZERTY_TO_US: Record<string, string> = {
  '&': '1',
  'é': '2',
  '"': '3',
  "'": '4',
  '(': '5',
  '-': '6',
  'è': '7',
  _: '8',
  'ç': '9',
  'à': '0',
  ')': '-',
  q: 'a',
  a: 'q',
  Q: 'A',
  A: 'Q',
  w: 'z',
  z: 'w',
  W: 'Z',
  Z: 'W',
  ',': 'm',
  '?': 'M',
  m: ';',
  M: ':',
  '!': '/',
  ':': '.',
  ';': ',',
};

function fromAzerty(text: string): string {
  let out = '';
  for (const ch of text) out += AZERTY_TO_US[ch] ?? ch;
  return out;
}

function readId(text: string): string | null {
  const match = ORDER_LINK.exec(text) ?? BARE_ID.exec(text);
  return match ? match[1].toLowerCase() : null;
}

/** The order id in a scanned text, or null when it holds none. */
export function orderIdFromScan(text: string): string | null {
  if (!text) return null;
  return readId(text) ?? readId(fromAzerty(text));
}

/**
 * The production sheet of an order page, for a technician who scanned
 * the QR code: `/dashboard/orders/<id>` → `/dashboard/production/<id>`.
 * Null for any other path.
 */
export function productionPathForOrderPage(pathname: string): string | null {
  const match = new RegExp(`^/dashboard/orders/(${UUID})/?$`, 'i').exec(
    pathname,
  );
  return match ? `/dashboard/production/${match[1].toLowerCase()}` : null;
}

/**
 * Collects the keys a barcode reader types while no field has the focus.
 * A reader types a character every few milliseconds; a person far slower.
 * Keys further apart than `gapMs` start a new reading, so normal typing
 * never adds up to a scan. `push` returns the order id as soon as the
 * keys typed so far hold one.
 */
export class ScanBuffer {
  private text = '';
  private last = -Infinity;
  private readonly gapMs: number;
  private readonly maxLength: number;

  constructor(gapMs = 60, maxLength = 200) {
    this.gapMs = gapMs;
    this.maxLength = maxLength;
  }

  push(key: string, at: number): string | null {
    if (at - this.last > this.gapMs) this.text = '';
    this.last = at;
    if (key === 'Enter') {
      const id = orderIdFromScan(this.text);
      this.text = '';
      return id;
    }
    if (key.length !== 1) return null;
    this.text = (this.text + key).slice(-this.maxLength);
    const id = orderIdFromScan(this.text);
    if (id) this.text = '';
    return id;
  }
}
