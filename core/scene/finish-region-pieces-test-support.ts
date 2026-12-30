// Questions about the convex pieces of a cover, in face or plan millimeters.

import { pointInPolygon, polygonArea } from '../geometry/polygon'
import type { Point } from '../model/types'

export type Piece = readonly Point[]

/** Below this cross product, three corners count as one straight side. */
const STRAIGHT = 1

export const holds = (pieces: readonly Piece[], x: number, y: number): boolean =>
  pieces.some((piece) => pointInPolygon({ x, y }, piece))

export const areaOf = (pieces: readonly Piece[]): number =>
  Math.round(pieces.reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0))

/** True when the outline turns one way only. */
export function isConvex(piece: Piece): boolean {
  const turns = piece.map((from, index) => {
    const via = piece[(index + 1) % piece.length]!
    const to = piece[(index + 2) % piece.length]!
    const cross = (via.x - from.x) * (to.y - via.y) - (via.y - from.y) * (to.x - via.x)
    return Math.abs(cross) < STRAIGHT ? 0 : Math.sign(cross)
  })
  return !(turns.includes(1) && turns.includes(-1))
}

const FEWEST_CORNERS = 3

/** The pieces that are empty, bound no ground, or are not convex. */
export const illFormed = (pieces: readonly Piece[]): Piece[] =>
  pieces.filter((piece) => piece.length < FEWEST_CORNERS || !isConvex(piece))
