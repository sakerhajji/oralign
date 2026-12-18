import qrcode from 'qrcode-generator';
import { orderSheetLink, qrSvg } from './order-sheet-qr';

const ORDER_ID = '0d578c49-84d1-4200-9cfa-79d67af572f6';

describe('orderSheetLink', () => {
  it('points at the order in the app, whatever the trailing slash', () => {
    expect(orderSheetLink('https://oralign.com.tn', ORDER_ID)).toBe(
      `https://oralign.com.tn/dashboard/orders/${ORDER_ID}`,
    );
    expect(orderSheetLink('https://oralign.com.tn//', ORDER_ID)).toBe(
      `https://oralign.com.tn/dashboard/orders/${ORDER_ID}`,
    );
  });
});

describe('qrSvg', () => {
  const link = orderSheetLink('https://oralign.com.tn', ORDER_ID);

  it('an order link is a version 5 code (37 modules) with its quiet zone', () => {
    // 37 modules + 4 white modules on each side.
    expect(qrSvg(link)).toContain('viewBox="0 0 45 45"');
  });

  it('draws exactly the dark modules of the code', () => {
    const qr = qrcode(0, 'M');
    qr.addData(link, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    let dark = 0;
    for (let r = 0; r < n; r += 1)
      for (let c = 0; c < n; c += 1) if (qr.isDark(r, c)) dark += 1;

    const path = /<path d="([^"]+)"/.exec(qrSvg(link))?.[1] ?? '';
    const drawn = [...path.matchAll(/h(\d+)v1/g)].reduce(
      (sum, m) => sum + Number(m[1]),
      0,
    );
    expect(drawn).toBe(dark);
  });

  it('is the same code for the same link', () => {
    expect(qrSvg(link)).toBe(qrSvg(link));
  });

  it('escapes its label', () => {
    expect(qrSvg(link, 'A "b" <c> & d')).toContain(
      'aria-label="A &quot;b&quot; &lt;c> &amp; d"',
    );
  });
});
