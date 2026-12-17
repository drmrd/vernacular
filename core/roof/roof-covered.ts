import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import type { PlacedRoofBody } from './placed-roof-bodies'

/** Whether the roofs hide the whole candidate, so that it would draw no line of its own. */
export function isRoofCovered(
  candidate: PlacedRoofBody,
  roofs: readonly PlacedRoofBody[],
): boolean {
  return deriveJoinedRoofGeometry(candidate, roofs).lines.length === 0
}
