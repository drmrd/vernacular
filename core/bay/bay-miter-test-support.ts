import type { Bay } from '../model/bay'
import { bowArc } from './bow-arc'

/** The least jamb past the corner of the shorter face of a mitered corner: a stout glazing bar. */
export const FACE_PAST_MITER_MM = 12.5

/**
 * How far the corner of the shorter face of a mitered corner between two walls of one thickness
 * stands back from the corner of the centerline, in millimeters. Between two facets of a bow the
 * shorter face is the room face.
 */
export function setbackOf(wallThickness: number, turn: number): number {
  return (wallThickness / 2) * Math.tan(turn / 2)
}

/**
 * How far the shorter face of the host wall end of a bay stands back from the centerline corner, in
 * millimeters. The host piece and the end facet meet at a deflection of `turn`: the exterior face
 * is the shorter one when the host wall is the thicker, and the room face otherwise.
 */
export function hostEndSetbackOf(
  hostThickness: number,
  facetThickness: number,
  turn: number,
): number {
  return Math.abs(hostThickness - facetThickness * Math.cos(turn)) / (2 * Math.sin(turn))
}

/**
 * The setback at each corner of a bow, from the host wall at one end to the host wall at the other,
 * when every facet wall is `wallThickness` thick and the host wall is `hostThickness` thick (the
 * same by default).
 */
export function cornerSetbacks(
  bow: Bay,
  wallThickness: number,
  hostThickness = wallThickness,
): number[] {
  const { halfAngle, turn } = bowArc(bow)
  const wallEnd = hostEndSetbackOf(hostThickness, wallThickness, halfAngle - turn / 2)
  const between = setbackOf(wallThickness, turn)
  return [wallEnd, ...Array<number>((bow.segments ?? 0) - 1).fill(between), wallEnd]
}

/** The least wall that a window keeps at a corner of a bow: the setback and the face past the miter. */
export function miterFloors(
  bow: Bay,
  wallThickness: number,
  hostThickness = wallThickness,
): number[] {
  return cornerSetbacks(bow, wallThickness, hostThickness).map(
    (setback) => setback + FACE_PAST_MITER_MM,
  )
}

/** The sides of a box bay stand square to its host wall. */
const SQUARE_SIDE_DEGREES = 90
const DEGREES_PER_HALF_TURN = 180

export interface BayWallThicknesses {
  facetThickness: number
  hostThickness: number
}

/**
 * The miter floor at each corner of a canted or box bay, from the host wall at its start to the host
 * wall at its end. The front runs parallel to the host wall, so each side turns by its own angle
 * both where it leaves the wall and where it meets the front.
 */
export function threeFacetMiterFloors(
  bay: Bay,
  { facetThickness, hostThickness }: BayWallThicknesses,
): number[] {
  const startDegrees = bay.sideAngle ?? SQUARE_SIDE_DEGREES
  const endDegrees = bay.endSideAngle ?? startDegrees
  const radians = (degrees: number) => (degrees * Math.PI) / DEGREES_PER_HALF_TURN
  const [start, end] = [radians(startDegrees), radians(endDegrees)]
  return [
    hostEndSetbackOf(hostThickness, facetThickness, start),
    setbackOf(facetThickness, start),
    setbackOf(facetThickness, end),
    hostEndSetbackOf(hostThickness, facetThickness, end),
  ].map((setback) => setback + FACE_PAST_MITER_MM)
}
