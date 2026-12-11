/**
 * Where a long email address may wrap onto the next line.
 *
 * An address is one unbreakable word for the browser: in a narrow column
 * it either ends in « … » or, with `overflow-wrap: anywhere`, breaks at
 * whatever letter reaches the edge (« cabinet.ben-salah@gm » / « ail.com »).
 * The usual typographic rule breaks it after « @ » and before a « . »,
 * « - », « _ » or « + », so each line still reads as a piece of the
 * address. The caller puts a <wbr> between the parts: no character is
 * added or lost, so copying the address still gives it whole.
 *
 * Plain TS with no JSX, so `node --test` loads it directly.
 */

const BREAK_BEFORE = new Set([".", "-", "_", "+"])

/** The address cut at its break opportunities; `parts.join("")` is `email`. */
export function emailLineBreakParts(email: string): string[] {
  const parts: string[] = []
  let current = ""
  for (const ch of email) {
    if (BREAK_BEFORE.has(ch) && current) {
      parts.push(current)
      current = ""
    }
    current += ch
    if (ch === "@") {
      parts.push(current)
      current = ""
    }
  }
  if (current) parts.push(current)
  return parts
}
