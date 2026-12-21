import { nextOf } from '../geometry/convex-loop-rules'
import { withoutSpan } from '../geometry/rectangle-union'
import { sideSpan, spanOnSide, type Stretch } from '../geometry/stretch'
import { OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'

function stretchesOf(outline: readonly { start: Point }[]): Stretch[] {
  return outline.map((edge, index) => ({
    start: edge.start,
    end: nextOf(outline, index, edge).start,
  }))
}

/**
 * Whether sides of the roof bodies lie along every outline edge over its whole length. A part of an
 * edge within the outline tolerance is too short to count, as the rectangles are found with it.
 */
export function roofCoversEveryEdge(porch: Porch, bodies: readonly Roof[]): boolean {
  const bodySides = bodies.flatMap((body) => stretchesOf(body.outline))
  return stretchesOf(porch.outline).every((edge) =>
    bodySides
      .flatMap((side) => spanOnSide(edge, side) ?? [])
      .reduce(
        (uncovered, covered) => uncovered.flatMap((part) => withoutSpan(part, covered)),
        [sideSpan(edge)],
      )
      .every((part) => part.to - part.from <= OUTLINE_TOLERANCE_MM),
  )
}
