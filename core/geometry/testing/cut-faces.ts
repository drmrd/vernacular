import type { Point } from '../../model/types'
import type { Triangle } from '../cut-by-covers'
import { box } from './region-fixtures'

const FACE_WIDTH_MM = 4000
const FACE_HEIGHT_MM = 2400
const WAINSCOT_HEIGHT_MM = 900
/** Where the diagonal cover starts, how wide it is, and how far it runs along the face. */
const DIAGONAL_START_MM = 1000
const DIAGONAL_WIDTH_MM = 800
const DIAGONAL_RUN_MM = 2000

export function at(x: number, y: number): Point {
  return { x, y }
}

/** A cover as wide as the face, between the two heights. */
export function band(minY: number, maxY: number): Point[] {
  return box({ minX: 0, minY, maxX: FACE_WIDTH_MM, maxY })
}

export const [A, B, C, D] = [
  at(0, 0),
  at(FACE_WIDTH_MM, 0),
  at(FACE_WIDTH_MM, FACE_HEIGHT_MM),
  at(0, FACE_HEIGHT_MM),
]

/** A face of 4000 by 2400, counterclockwise, with its shared side from B to D. */
export const FACE: Triangle[] = [
  [A, B, D],
  [B, C, D],
]

export const WAINSCOT = band(0, WAINSCOT_HEIGHT_MM)

export const DIAGONAL = [
  at(DIAGONAL_START_MM, 0),
  at(DIAGONAL_START_MM + DIAGONAL_WIDTH_MM, 0),
  at(DIAGONAL_START_MM + DIAGONAL_WIDTH_MM + DIAGONAL_RUN_MM, FACE_HEIGHT_MM),
  at(DIAGONAL_START_MM + DIAGONAL_RUN_MM, FACE_HEIGHT_MM),
]

export function reversedTriangle([a, b, c]: Triangle): Triangle {
  return [c, b, a]
}
