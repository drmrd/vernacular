import { leftNormal, type Point } from '../../core'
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

/** The positions of one flat fan over each of the convex `parts`, lifted to `height`. */
export function levelFans(parts: Point[][], height: number): number[] {
  return parts.flatMap((part) => levelFan(part, height))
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

/** The texture coordinates of `sheets`, in the order of their positions. */
export function sheetUvs(sheets: Sheet[], placement: SurfaceImagePlacement): number[] {
  return sheets.flatMap((sheet) => wallFaceUvs(sheet.positions, sheet.outwardNormal, placement))
}

/** The vertex positions of a prism's faces, with a way to texture them. */
export interface PrismFaces {
  positions: number[]
  uvsFor(placement: SurfaceImagePlacement): number[]
}

/** The faces of a solid: its upright sheets, then its upward faces, then its downward faces. */
export function facesOf({
  sheets,
  top,
  underside,
}: {
  sheets: Sheet[]
  top: number[]
  underside: number[]
}): PrismFaces {
  return {
    positions: [...sheets.flatMap((sheet) => sheet.positions), ...top, ...underside],
    uvsFor: (placement) => [
      ...sheetUvs(sheets, placement),
      ...planSurfaceUvs(top, 'up', placement),
      ...planSurfaceUvs(underside, 'down', placement),
    ],
  }
}

/** The faces of a prism over a convex counterclockwise `outline`: its sides, its top, and its underside. */
export function prismFaces(outline: Point[], bottom: number, top: number): PrismFaces {
  const sheets = outlineSheets(outline, bottom, top)
  const cap = levelFan(outline, top)
  const underside = reversedVertexOrder(levelFan(outline, bottom))
  return facesOf({ sheets, top: cap, underside })
}
