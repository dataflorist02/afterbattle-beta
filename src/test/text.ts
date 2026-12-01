/**
 * Spec 35 §4: a number and its noun are joined by a non-breaking space ("5 bitew"). Tests that
 * check the words read the text with plain spaces; the hard space itself is checked where it is
 * made (src/lib/plural.test.ts, src/lib/format.test.ts).
 */
const HARD_SPACE = new RegExp(String.fromCharCode(0xa0), "g");

export const plain = (text: string | null | undefined): string =>
  (text ?? "").replace(HARD_SPACE, " ");
