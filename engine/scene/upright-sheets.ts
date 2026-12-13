import { leftNormal, leftPerp, shift, type Point } from '../../core'
import type { SurfaceImagePlacement } from '../materials/material-provider'

import {
  fanPositions,
  reversedVertexOrder,
  uprightQuadPositions,
  type UprightQuad,
} from './geometry-utils'
import { planSurfaceUvs, wallFaceUvs } from './surface-uvs'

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

/** The corners, counterclockwise, of a rectangle `along` long and `across` wide, centered and turned to `axis`. */
export function rectangleOutline(
  center: Point,
  axis: Point,
  { along, across }: { along: number; across: number },
): Point[] {
  const side = leftPerp(axis)
  const reach = (lengthwise: number, crosswise: number): Point =>
    shift(shift(center, axis, lengthwise), side, crosswise)
  return [
    reach(-along / 2, -across / 2),
    reach(along / 2, -across / 2),
    reach(along / 2, across / 2),
    reach(-along / 2, across / 2),
  ]
}

/** The vertex positions of a prism's faces, with a way to texture them. */
export interface PrismFaces {
  positions: number[]
  uvsFor(placement: SurfaceImagePlacement): number[]
}

/** The faces of a prism over a convex counterclockwise `outline`: its sides, its top, and its underside. */
export function prismFaces(outline: Point[], bottom: number, top: number): PrismFaces {
  const sheets = outlineSheets(outline, bottom, top)
  const cap = levelFan(outline, top)
  const underside = reversedVertexOrder(levelFan(outline, bottom))
  return {
    positions: [...sheets.flatMap((sheet) => sheet.positions), ...cap, ...underside],
    uvsFor: (placement) => [
      ...sheets.flatMap((sheet) => wallFaceUvs(sheet.positions, sheet.outwardNormal, placement)),
      ...planSurfaceUvs(cap, 'up', placement),
      ...planSurfaceUvs(underside, 'down', placement),
    ],
  }
}
