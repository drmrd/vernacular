import { roofEdgeFacing, type Roof } from '../../../core'
import { namesBySide } from '../compass-side-names'

interface NamedRoofEdges {
  ids: readonly string[]
  part: 'side' | 'gable'
}

/** The name of a part on each edge, by edge id: "North gable", or "North gable 1" when two share a point. */
export function roofEdgeNames(
  roof: Roof,
  northBearing: number | undefined,
  { ids, part }: NamedRoofEdges,
): ReadonlyMap<string, string> {
  const onSides = ids.flatMap((id) => {
    const side = roofEdgeFacing(roof, id, northBearing)
    return side === undefined ? [] : [{ id, side }]
  })
  return namesBySide(onSides, part)
}

/** The name of each side, by edge id: "North side", or "North side 1" when two share a point. */
export function roofSideNames(
  roof: Roof,
  northBearing: number | undefined,
): ReadonlyMap<string, string> {
  const ids = roof.outline.map(({ id }) => id)
  return roofEdgeNames(roof, northBearing, { ids, part: 'side' })
}
