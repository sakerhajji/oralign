import qrcode from 'qrcode-generator';

/**
 * The order sheet's QR code (owner's request, 2026-12-18): it holds the
 * order's address in the app, so
 * - a phone camera opens the order directly (after sign-in if needed);
 * - a USB barcode reader on the Orders page types the address into the
 *   search box, and the page opens the order (frontend
 *   lib/orders/order-scan.ts reads the id back, even when the reader types
 *   on a French keyboard).
 * The order id, not the order code: the id never changes and carries no
 * patient name.
 */
export function orderSheetLink(frontendUrl: string, orderId: string): string {
  return `${frontendUrl.replace(/\/+$/, '')}/dashboard/orders/${encodeURIComponent(orderId)}`;
}

/** Modules of white the readers need around the code (ISO/IEC 18004). */
const QUIET_ZONE = 4;

/**
 * A QR code as one SVG path, crisp at any print size. Error correction
 * level M (15 %): a creased or smudged sheet still reads. An order link
 * is ~80 characters: version 5, 37 × 37 modules — at 21 mm on paper a
 * module is about 0.5 mm, comfortable for a phone and for a 2D reader.
 */
export function qrSvg(text: string, title = ''): string {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const count = qr.getModuleCount();
  const size = count + QUIET_ZONE * 2;
  let path = '';
  for (let row = 0; row < count; row += 1) {
    let col = 0;
    while (col < count) {
      if (!qr.isDark(row, col)) {
        col += 1;
        continue;
      }
      // One rectangle per run of dark modules: a short path.
      let run = 1;
      while (col + run < count && qr.isDark(row, col + run)) run += 1;
      path += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h${run}v1h-${run}z`;
      col += run;
    }
  }
  const label = title
    ? ` aria-label="${title.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')}"`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img"${label}><rect width="${size}" height="${size}" fill="#ffffff"/><path d="${path}" fill="#111111"/></svg>`;
}
