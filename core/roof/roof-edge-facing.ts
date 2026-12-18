import { outlineEdgeFacing, type CompassPoint } from '../geometry/outline-edge-facing'
import type { Roof } from '../model/roof'

/** The compass point a roof edge faces outward, or undefined for an unknown edge. */
export function roofEdgeFacing(
  roof: Roof,
  edgeId: string,
  northBearing = 0,
): CompassPoint | undefined {
  return outlineEdgeFacing(roof.outline, edgeId, northBearing)
}
