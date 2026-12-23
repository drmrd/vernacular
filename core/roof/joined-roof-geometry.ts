import { facesIn, joinedBodySetOf, type JoinedBodySet } from './joined-body-set'
import { joinedGableEndWalls } from './joined-gable-end-walls'
import { joinedRoofEaves } from './joined-roof-eaves'
import { joinedRoofGutters } from './joined-roof-gutters'
import { linesAmong } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofFootprint } from './roof-body'
import { roofEaves } from './roof-eaves'
import type { RoofGeometry } from './roof-geometry'
import { facesBehindTroughs, gutterLines } from './roof-gutters'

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
  const { soffits, fascias, eaveEnds } = joinedRoofEaves(placed, others, roofEaves(body))
  const cutTroughs = set.flatMap((joined) => joined.cutTroughs)
  const gutters = joinedRoofGutters(placed, cutTroughs)
  const ownTroughs = cutTroughs.filter((cut) => cut.placed === placed).map(({ trough }) => trough)
  return {
    roofId: body.roof.id,
    plateHeight: body.plateHeight,
    footprint: roofFootprint(body.roof),
    faces: facesBehindTroughs(facesIn(set, placed), ownTroughs),
    lines: [...linesAmong(set, placed), ...gutterLines(gutters)],
    gableEndWalls: joinedGableEndWalls(placed, others),
    soffits,
    fascias,
    eaveEnds,
    gutters,
  }
}
