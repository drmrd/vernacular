import { leftNormal, type Point } from '../../core'

import { fanPositions, uprightQuadPositions, type UprightQuad } from './geometry-utils'

/** An upright sheet and the plan direction it faces. */
export interface Sheet {
  positions: number[]
  outwardNormal: Point
}

/** The positions of a flat fan over `outline`, lifted to `height`. */
export function levelFan(outline: Point[], height: number): number[] {
  return fanPositions(outline.map((corner) => ({ ...corner, height })))
}

/**
 * The sheet along `from` to `to`, facing the right of that direction. On a counterclockwise
 * outline that is outward.
 */
export function sheetOf(quad: UprightQuad): Sheet {
  return {
    positions: uprightQuadPositions(quad),
    outwardNormal: leftNormal(quad.to, quad.from),
  }
}

/** One sheet along each edge of the closed `outline`, between `bottom` and `top`. */
export function outlineSheets(outline: Point[], bottom: number, top: number): Sheet[] {
  return outline.map((from, index) =>
    sheetOf({ from, to: outline[(index + 1) % outline.length]!, bottom, top }),
  )
}
