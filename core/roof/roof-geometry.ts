import type { Floor, Point } from '../model/types'
import type { Roof } from '../model/roof'
import { gableEndWalls, type GableEndWall } from './gable-end-walls'
import { roofBody, roofFootprint } from './roof-body'
import { roofEaves, type RoofFascia, type RoofSoffit } from './roof-eaves'
import { roofFaces, type RoofFace } from './roof-faces'
import { roofLines, type RoofLine } from './roof-lines'

/** The derived geometry of one roof: plan points and heights in millimeters, heights above the host floor. */
export interface RoofGeometry {
  roofId: string
  plateHeight: number
  footprint: Point[]
  faces: RoofFace[]
  lines: RoofLine[]
  gableEndWalls: GableEndWall[]
  soffits: RoofSoffit[]
  fascias: RoofFascia[]
}

/**
 * Derives the roof's geometry; the plate height falls back to the floor's default ceiling height.
 * Expects a roof that `checkedRoof` accepts (counterclockwise, convex); an unchecked roof gives an
 * empty geometry, not an error.
 */
export function deriveRoofGeometry(
  roof: Roof,
  floor: Pick<Floor, 'defaultCeilingHeight'>,
): RoofGeometry {
  const body = roofBody(roof, floor)
  const faces = roofFaces(body)
  const { soffits, fascias } = roofEaves(body, faces)
  return {
    roofId: roof.id,
    plateHeight: body.plateHeight,
    footprint: roofFootprint(roof),
    faces,
    lines: roofLines(body, faces),
    gableEndWalls: gableEndWalls(body),
    soffits,
    fascias,
  }
}
