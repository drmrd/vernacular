import { facesIn, joinedBodySetOf, type JoinedBodySet } from './joined-body-set'
import { joinedGableEndWalls } from './joined-gable-end-walls'
import { joinedRoofEaves } from './joined-roof-eaves'
import { linesAmong } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofFootprint } from './roof-body'
import { roofEaves } from './roof-eaves'
import type { RoofGeometry } from './roof-geometry'

/**
 * The geometry of one body among the others, in the shape of `deriveRoofGeometry`. A caller that asks
 * about several bodies of one set passes that set, so it is derived once.
 */
export function deriveJoinedRoofGeometry(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  set: JoinedBodySet = joinedBodySetOf([placed, ...others]),
): RoofGeometry {
  const { body } = placed
  const { soffits, fascias, eaveEnds, gutters } = joinedRoofEaves(placed, others, roofEaves(body))
  return {
    roofId: body.roof.id,
    plateHeight: body.plateHeight,
    footprint: roofFootprint(body.roof),
    faces: facesIn(set, placed),
    lines: linesAmong(set, placed),
    gableEndWalls: joinedGableEndWalls(placed, others),
    soffits,
    fascias,
    eaveEnds,
    gutters,
  }
}
