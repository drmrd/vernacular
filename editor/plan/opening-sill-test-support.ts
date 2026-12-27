import type { Point } from '../../core'
import type { StrokedPath } from './stroked-paths-test-support'
import type { ScreenPoint } from './viewport'

/**
 * The plain stone sill of the sample window on the plan: 1000 wide and centered at x 3000 on a
 * wall 100 thick along y 0, with the outdoors toward negative y.
 */
export const SILL_OUTLINE: readonly Point[] = [
  { x: 2450, y: -50 },
  { x: 2450, y: -90 },
  { x: 3550, y: -90 },
  { x: 3550, y: -50 },
]

/** How far apart, in screen pixels, two coordinates may lie and still count as the same. */
const SAME_PLACE_PX = 0.005

/** The strokes whose path is one line through the screen points, in their order, and no other. */
export function strokesThrough(
  strokes: readonly StrokedPath[],
  points: readonly ScreenPoint[],
): StrokedPath[] {
  return strokes.filter(({ rings }) => rings.length === 1 && runsThrough(rings[0]!, points))
}

function runsThrough(
  ring: readonly (readonly [number, number])[],
  points: readonly ScreenPoint[],
): boolean {
  const isSame = (actual: number, wanted: number): boolean =>
    Math.abs(actual - wanted) < SAME_PLACE_PX
  return (
    ring.length === points.length &&
    ring.every(([x, y], index) => isSame(x, points[index]!.x) && isSame(y, points[index]!.y))
  )
}
