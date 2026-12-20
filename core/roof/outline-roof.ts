import { nextOf, previousOf } from '../geometry/convex-loop-rules'
import { polygonArea } from '../geometry/polygon'
import { onOneLine, pointsCoincide } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { createRoof } from './create-roof'
import type { RoofStartingValues } from './roof-on-corners'

export type OutlineRoofRefusal = 'too-few-corners' | 'turns-inward' | 'roof-rule'

export type OutlineRoof = { readonly roof: Roof } | { readonly refusal: OutlineRoofRefusal }

function withoutRepeatedCorners(corners: readonly Point[]): Point[] {
  return corners.filter((corner, index) => !pointsCoincide(corner, nextOf(corners, index, corner)))
}

function withoutInLineCorners(corners: readonly Point[]): Point[] {
  // A zero-length segment at the corner asks whether the corner is within tolerance of the line
  // through its neighbors.
  return corners.filter(
    (corner, index) =>
      !onOneLine(
        corner,
        corner,
        previousOf(corners, index, corner),
        nextOf(corners, index, corner),
      ),
  )
}

function woundCounterclockwise(corners: readonly Point[]): Point[] {
  return polygonArea(corners) < 0 ? [...corners].reverse() : [...corners]
}

/** A hip roof with every edge an eave on the corners, wound counterclockwise. */
export function outlineRoof(corners: readonly Point[], values: RoofStartingValues): OutlineRoof {
  const kept = woundCounterclockwise(withoutInLineCorners(withoutRepeatedCorners(corners)))
  return {
    roof: createRoof({
      edges: kept.map((start) => ({ start })),
      pitch: values.pitch,
      overhang: values.overhang,
    }),
  }
}
