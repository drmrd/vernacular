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
 * The setback at each corner of a bow, from the host wall at one end to the host wall at the other,
 * when every facet wall and the host wall are `wallThickness` thick.
 */
export function cornerSetbacks(bow: Bay, wallThickness: number): number[] {
  const { halfAngle, turn } = bowArc(bow)
  const wallEnd = setbackOf(wallThickness, halfAngle - turn / 2)
  const between = setbackOf(wallThickness, turn)
  return [wallEnd, ...Array<number>((bow.segments ?? 0) - 1).fill(between), wallEnd]
}

/** The least wall that a window keeps at a corner of a bow: the setback and the face past the miter. */
export function miterFloors(bow: Bay, wallThickness: number): number[] {
  return cornerSetbacks(bow, wallThickness).map((setback) => setback + FACE_PAST_MITER_MM)
}
