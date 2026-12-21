import type { Point } from '../model/types'
import { spanOf, type Span } from './rectangle-union'
import { OUTLINE_TOLERANCE_MM } from './tolerance'
import { crossProduct, dot, subtract, unit } from './vector'

export interface Stretch {
  start: Point
  end: Point
}

/** How far the edge reaches along the side, or undefined for an edge on another line. */
export function spanOnSide(side: Stretch, edge: Stretch): Span | undefined {
  const direction = unit(subtract(side.end, side.start))
  const offsets = [edge.start, edge.end].map((point) => subtract(point, side.start))
  const liesOnLine = offsets.every(
    (offset) => Math.abs(crossProduct(direction, offset)) <= OUTLINE_TOLERANCE_MM,
  )
  return liesOnLine ? spanOf(offsets.map((offset) => dot(offset, direction))) : undefined
}

export function sideSpan(side: Stretch): Span {
  const run = subtract(side.end, side.start)
  return { from: 0, to: Math.hypot(run.x, run.y) }
}
