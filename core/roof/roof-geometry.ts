import type { Floor, Point } from '../model/types'
import type { Roof } from '../model/roof'
import { gableEndWalls, type GableEndWall } from './gable-end-walls'
import { roofBody, roofFootprint } from './roof-body'
import { type RoofEaveEnd, roofEaves, type RoofFascia, type RoofSoffit } from './roof-eaves'
import { roofFaces, type RoofFace } from './roof-faces'
import {
  facesBehindTroughs,
  gutterLines,
  NO_GUTTER_PARTS,
  type RoofGutterParts,
  troughsOf,
} from './roof-gutters'
import { roofLines, type RoofLine } from './roof-lines'
import { acceptedRoof } from './roof-rules'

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
  eaveEnds: RoofEaveEnd[]
  gutters: RoofGutterParts
}

/**
 * Derives the roof's geometry; the plate height falls back to the floor's default ceiling height.
 * The roof goes through `checkedRoof` first, so a clockwise roof gets the geometry of its
 * counterclockwise form and a roof that the rules reject gives an empty geometry, never an error.
 */
export function deriveRoofGeometry(
  candidate: Roof,
  floor: Pick<Floor, 'defaultCeilingHeight'>,
): RoofGeometry {
  const roof = acceptedRoof(candidate)
  if (roof === undefined) {
    return emptyRoofGeometry(candidate.id, roofBody(candidate, floor).plateHeight)
  }
  const body = roofBody(roof, floor)
  const faces = roofFaces(body)
  const { soffits, fascias, eaveEnds, gutters } = roofEaves(body, faces)
  return {
    roofId: roof.id,
    plateHeight: body.plateHeight,
    footprint: roofFootprint(roof),
    faces: facesBehindTroughs(faces, troughsOf(body, faces, fascias)),
    lines: [...roofLines(body, faces), ...gutterLines(gutters)],
    gableEndWalls: gableEndWalls(body),
    soffits,
    fascias,
    eaveEnds,
    gutters,
  }
}

function emptyRoofGeometry(roofId: string, plateHeight: number): RoofGeometry {
  return {
    roofId,
    plateHeight,
    footprint: [],
    faces: [],
    lines: [],
    gableEndWalls: [],
    soffits: [],
    fascias: [],
    eaveEnds: [],
    gutters: NO_GUTTER_PARTS,
  }
}
