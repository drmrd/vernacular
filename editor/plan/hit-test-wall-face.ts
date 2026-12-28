import {
  effectiveWallThickness,
  pathEnd,
  pathStart,
  rawWallId,
  type Point,
  type WallSceneNode,
} from '../../core'

/** One half, as a multiplier on a wall's effective assembly thickness to reach a face from its centerline. */
const HALF = 0.5

/**
 * The wall face a plan pointer points at: the raw wall id (no `wall:` prefix) plus
 * which paintable side faces the pointer. `left`/`right` match the model and the strips of
 * wall-face-strips, so the inspector A/B chips line up.
 */
export interface WallFaceHit {
  wallId: string
  side: 'left' | 'right'
  /** Distance from the start of the wall. */
  alongMm: number
}

interface FaceProjection {
  /** Perpendicular distance from the wall centerline (signed: positive is the left side). */
  signed: number
  /** Fraction along the segment; below 0 or above 1 is past an endpoint. */
  along: number
  /** The same place as a distance from the start of the wall. */
  alongMm: number
}

/**
 * Project `point` onto the wall's local frame: the perpendicular (signed, so the
 * sign names the face) and the along-axis fraction. A degenerate (zero-length)
 * wall has no direction, so it reports a fraction outside [0, 1] to skip it.
 */
function projectOntoWall(point: Point, wall: WallSceneNode): FaceProjection {
  const path = wall.path
  const start = pathStart(path)
  const end = pathEnd(path)
  const dx = end.x - start.x
  const dy = end.y - start.y
  const lengthSquared = dx * dx + dy * dy
  if (lengthSquared === 0) {
    return { signed: Infinity, along: -1, alongMm: 0 }
  }
  const length = Math.sqrt(lengthSquared)
  const px = point.x - start.x
  const py = point.y - start.y
  // perp = (-dir.y, dir.x); a positive dot puts the point on the left face, matching offsetBand.
  const signed = (px * -dy + py * dx) / length
  const along = (px * dx + py * dy) / lengthSquared
  return { signed, along, alongMm: along * length }
}

/**
 * The nearer face of the closest wall a plan pointer addresses, or null when the
 * pointer is past every wall. Between the wall's endpoints, a pointer inside the body
 * (the wall's effective assembly thickness) picks the face on its own side of the
 * centerline, and so does one within `tolerance` past a face. The later of two walls
 * at the same distance wins.
 */
export function hitTestWallFace(
  walls: readonly WallSceneNode[],
  point: Point,
  tolerance: number,
): WallFaceHit | null {
  let best: WallFaceHit | null = null
  // Seeded with the tolerance so the same `<=` test both bounds the band and tracks the winner.
  let bestDistance = tolerance
  for (const wall of walls) {
    const { signed, along, alongMm } = projectOntoWall(point, wall)
    if (along < 0 || along > 1) {
      continue
    }
    const side = signed >= 0 ? 'left' : 'right'
    const faceDistance = Math.max(0, Math.abs(signed) - effectiveWallThickness(wall) * HALF)
    if (faceDistance <= bestDistance) {
      bestDistance = faceDistance
      best = { wallId: rawWallId(wall), side, alongMm }
    }
  }
  return best
}
