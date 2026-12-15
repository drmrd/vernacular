import type { Project } from '../model/types'
import { joinedRoofEaves } from './joined-roof-eaves'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { placedOf, roofOfCorners } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { roofEaves, type RoofEaves, type RoofFascia, type RoofSoffit } from './roof-eaves'
import { othersOf } from './visible-roof-faces-test-support'

/** The boxed eave of the roof with the given id when it stands alone. */
export function eavesAlone(project: Pick<Project, 'floors'>, roofId: string): RoofEaves {
  return roofEaves(placedOf(project, roofId).body)
}

/** The boxed eave of the roof with the given id with the parts inside the other bodies removed. */
export function joinedEavesOf(project: Pick<Project, 'floors'>, roofId: string): RoofEaves {
  const placed = placedOf(project, roofId)
  return joinedRoofEaves(
    placed,
    othersOf(placedRoofBodies(project), placed),
    roofEaves(placed.body),
  )
}

/** The soffits of the given edge, from west to east. */
export function soffitsOn(eaves: RoofEaves, edgeId: string): RoofSoffit[] {
  return eaves.soffits
    .filter((soffit) => soffit.edgeId === edgeId)
    .sort((first, second) => leftmostX(first) - leftmostX(second))
}

function leftmostX(soffit: RoofSoffit): number {
  return Math.min(...soffit.corners.map(({ x }) => x))
}

/** The fascias of the given edge, from west to east and then from south to north, whichever way each runs. */
export function fasciasOn(fascias: readonly RoofFascia[], edgeId: string): RoofFascia[] {
  return fascias
    .filter((fascia) => fascia.edgeId === edgeId)
    .sort(
      (first, second) =>
        leftmostFasciaX(first) - leftmostFasciaX(second) ||
        southmostFasciaY(first) - southmostFasciaY(second),
    )
}

function leftmostFasciaX({ from, to }: RoofFascia): number {
  return Math.min(from.x, to.x)
}

function southmostFasciaY({ from, to }: RoofFascia): number {
  return Math.min(from.y, to.y)
}

/** An all-eave rectangle roof with the given plate height, from its south-west to its north-east corner. */
export function rectangleRoofWithPlate(
  id: string,
  corners: { southWest: Point; northEast: Point },
  plateHeight: number,
): Roof {
  const { southWest, northEast } = corners
  return {
    ...roofOfCorners(id, [
      { point: southWest, kind: 'eave' },
      { point: { x: northEast.x, y: southWest.y }, kind: 'eave' },
      { point: northEast, kind: 'eave' },
      { point: { x: southWest.x, y: northEast.y }, kind: 'eave' },
    ]),
    plateHeight,
  }
}
