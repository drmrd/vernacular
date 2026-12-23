import { roofEdgeFacing, type Roof } from '../../../core'
import { namesBySide } from '../compass-side-names'

/** The name of each side, by edge id: "North side", or "North side 1" when two share a point. */
export function roofSideNames(
  roof: Roof,
  northBearing: number | undefined,
): ReadonlyMap<string, string> {
  const sides = roof.outline.flatMap(({ id }) => {
    const side = roofEdgeFacing(roof, id, northBearing)
    return side === undefined ? [] : [{ id, side }]
  })
  return namesBySide(sides, 'side')
}
