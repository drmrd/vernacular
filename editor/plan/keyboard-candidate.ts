import type { Point } from '../../core'

export const CANDIDATE_STEP_MM = 100

/**
 * Move the candidate point by one grid step for an arrow key, returning null
 * for any other key. The motion is in world space (y increases upward),
 * matching the selection nudge, so ArrowUp adds to y and ArrowDown subtracts.
 *
 * @param step distance to move, usually `CANDIDATE_STEP_MM` so authoring and
 *   editing share one motion granularity with the selection nudge.
 */
export function nudgeCandidate(point: Point, key: string, step: number): Point | null {
  switch (key) {
    case 'ArrowUp':
      return { x: point.x, y: point.y + step }
    case 'ArrowDown':
      return { x: point.x, y: point.y - step }
    case 'ArrowLeft':
      return { x: point.x - step, y: point.y }
    case 'ArrowRight':
      return { x: point.x + step, y: point.y }
    default:
      return null
  }
}

// The plan axis nearest to a direction, with a tie going to the north-south axis.
function nearestAxis(direction: Point): Point {
  return Math.abs(direction.x) > Math.abs(direction.y)
    ? { x: Math.sign(direction.x), y: 0 }
    : { x: 0, y: Math.sign(direction.y) }
}

/**
 * Move the candidate one step for an arrow key as seen by a viewer who looks along `forward`, in
 * plan space and snapped to the nearest plan axis: ArrowUp moves away from the viewer and
 * ArrowRight to the viewer's right. Returns null for any other key. A viewer who looks plan north
 * moves the candidate as `nudgeCandidate` does.
 */
// eslint-disable-next-line max-params -- the nudge of `nudgeCandidate` plus the way the viewer looks
export function nudgeCandidateInView(
  point: Point,
  key: string,
  step: number,
  forward: Point,
): Point | null {
  const offset = nudgeCandidate({ x: 0, y: 0 }, key, step)
  if (!offset) return null
  const ahead = nearestAxis(forward)
  // The right of the viewer is the clockwise quarter turn of ahead: (ahead.y, -ahead.x).
  return {
    x: point.x + offset.y * ahead.x + offset.x * ahead.y,
    y: point.y + offset.y * ahead.y - offset.x * ahead.x,
  }
}

/** Where the keyboard candidate is, in whole millimeters, in the sentence the built-in tools speak. */
export function candidateSentence(point: Point): string {
  return `Candidate at ${Math.round(point.x)}, ${Math.round(point.y)}`
}
