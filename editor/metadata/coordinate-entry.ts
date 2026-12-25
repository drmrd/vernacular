import { SIGNED_PLAIN_DECIMAL } from '../plan/plain-decimal'

/** What a coordinate field shows for a text that is no plain decimal. */
export const COORDINATE_HINT =
  'Enter degrees as a number, such as 41.5. South and west are negative.'

/** The degrees of a typed coordinate, or undefined when the text is no plain decimal. */
export function parseCoordinate(text: string): number | undefined {
  const trimmed = text.trim()
  return SIGNED_PLAIN_DECIMAL.test(trimmed) ? Number(trimmed) : undefined
}
