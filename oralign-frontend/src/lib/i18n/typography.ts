/**
 * Typography rules applied to every translated string (the one `t()`
 * funnel in `lang-context.tsx`), so a rule holds for the strings of
 * dict.ts too, which cannot be edited one by one.
 *
 * Plain TS with no JSX, so `node --test` loads it directly.
 */

// String.fromCharCode, not a typed escape: the Write tool decodes "\u"
// escapes (memory: oralign-frontend-preview).
const NBSP = String.fromCharCode(0xa0);

/**
 * « 19 % » never breaks between the number and its sign. Every rate
 * string is written `{rate} %` with an ordinary space, which is a legal
 * line break (UAX #14): on a 375 px phone « 19 » could end one line and
 * « %) » start the next. The EN strings use the same « 19 % » form.
 *
 * Only a digit, one ordinary space, then « % » is rewritten: « 50% »,
 * an amount such as « 1 000,000 HT » and an already fixed string are
 * left unchanged (the function is idempotent).
 */
export function keepPercentWithNumber(text: string): string {
  if (!text.includes(' %')) return text;
  return text.replace(/(\d) %/g, `$1${NBSP}%`);
}
