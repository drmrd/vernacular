/** The runs of code points that XML 1.0 forbids, apart from the surrogates. */
const FORBIDDEN_RUNS = [
  { first: 0x00, last: 0x08 },
  { first: 0x0b, last: 0x0c },
  { first: 0x0e, last: 0x1f },
  { first: 0xfffe, last: 0xffff },
]

/**
 * Every character that XML 1.0 forbids in a document, apart from the surrogates, which are
 * wrong only without their partner.
 */
export const FORBIDDEN_XML_CHARACTERS: readonly string[] = FORBIDDEN_RUNS.flatMap(
  ({ first, last }) =>
    Array.from({ length: last - first + 1 }, (_, index) => String.fromCodePoint(first + index)),
)
