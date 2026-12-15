import { joinedGableEndWalls } from './joined-gable-end-walls'
import { joinedRoofEaves } from './joined-roof-eaves'
import { joinedRoofLines } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofFootprint } from './roof-body'
import { roofEaves } from './roof-eaves'
import type { RoofGeometry } from './roof-geometry'
import { visibleRoofFaces } from './visible-roof-faces'

/** The geometry of one body among the others, in the shape of `deriveRoofGeometry`. */
export function deriveJoinedRoofGeometry(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): RoofGeometry {
  const { body } = placed
  const faces = visibleRoofFaces(placed, others)
  const { soffits, fascias, eaveEnds } = joinedRoofEaves(placed, others, roofEaves(body))
  return {
    roofId: body.roof.id,
    plateHeight: body.plateHeight,
    footprint: roofFootprint(body.roof),
    faces,
    lines: joinedRoofLines(placed, others, faces),
    gableEndWalls: joinedGableEndWalls(placed, others),
    soffits,
    fascias,
    eaveEnds,
  }
}
