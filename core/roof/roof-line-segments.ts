import { distance } from '../geometry/point'
import { distanceToSegment } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import type { RoofPoint } from './roof-body'
import type { RoofFace } from './roof-faces'
import type { RoofLine } from './roof-lines'

/** The point of the edge from `from` to `to` over `corner`, its height read along the edge. */
function pointAlongEdge(from: RoofPoint, to: RoofPoint, corner: RoofPoint): RoofPoint {
  const fraction = distance(from, corner) / distance(from, to)
  return { x: corner.x, y: corner.y, height: from.height + fraction * (to.height - from.height) }
}

/** The distinct corners that lie inside the edge, ordered from `from` to `to`. */
function cornersInsideEdge(
  from: RoofPoint,
  to: RoofPoint,
  corners: readonly RoofPoint[],
): RoofPoint[] {
  const inside = corners.filter(
    (corner) =>
      !pointsCoincide(corner, from) &&
      !pointsCoincide(corner, to) &&
      distanceToSegment(corner, from, to) <= LENGTH_TOLERANCE_MM,
  )
  const distinct = inside.filter(
    (corner, index) => !inside.slice(0, index).some((earlier) => pointsCoincide(earlier, corner)),
  )
  return distinct
    .sort((first, second) => distance(from, first) - distance(from, second))
    .map((corner) => pointAlongEdge(from, to, corner))
}

/**
 * The faces with every corner of another piece that lies inside one of their edges added as a
 * corner, so an edge that is a crease over one part and no line over another is named in parts.
 */
export function facesSplitAtCorners(faces: readonly RoofFace[]): RoofFace[] {
  const corners = faces.flatMap((face) => face.corners)
  return faces.map((face) => ({
    ...face,
    corners: face.corners.flatMap((from, index) => {
      // `from` only satisfies the type checker: the index is always within the corners.
      const to = face.corners[(index + 1) % face.corners.length] ?? from
      return [from, ...cornersInsideEdge(from, to, corners)]
    }),
  }))
}

function distanceInSpace(first: RoofPoint, second: RoofPoint): number {
  return Math.hypot(second.x - first.x, second.y - first.y, second.height - first.height)
}

/** The far ends of two lines that meet at a shared end and run on in one straight line in 3D. */
function straightThrough(
  first: readonly [RoofPoint, RoofPoint],
  second: readonly [RoofPoint, RoofPoint],
): boolean {
  const [firstFar, firstShared] = first
  const [secondShared, secondFar] = second
  if (!pointsCoincide(firstShared, secondShared)) return false
  const bent = distanceInSpace(firstFar, firstShared) + distanceInSpace(secondShared, secondFar)
  return bent - distanceInSpace(firstFar, secondFar) <= LENGTH_TOLERANCE_MM
}

function joinedLine(first: RoofLine, second: RoofLine): RoofLine | undefined {
  if (first.kind !== second.kind) return undefined
  const firstEnds = [
    [first.from, first.to],
    [first.to, first.from],
  ] as const
  const secondEnds = [
    [second.from, second.to],
    [second.to, second.from],
  ] as const
  for (const firstPair of firstEnds) {
    const secondPair = secondEnds.find((pair) => straightThrough(firstPair, pair))
    if (secondPair !== undefined) return { kind: first.kind, from: firstPair[0], to: secondPair[1] }
  }
  return undefined
}

/** The lines with `line` added, joined with every line it runs straight on from. */
function withLineJoined(joined: readonly RoofLine[], line: RoofLine): RoofLine[] {
  for (const [index, existing] of joined.entries()) {
    const merged = joinedLine(existing, line)
    if (merged !== undefined) {
      return withLineJoined(
        joined.filter((_, other) => other !== index),
        merged,
      )
    }
  }
  return [...joined, line]
}

/** The lines with every pair of one kind that shares an end and runs straight on joined into one. */
export function joinedCollinearLines(lines: readonly RoofLine[]): RoofLine[] {
  return lines.reduce<RoofLine[]>(withLineJoined, [])
}
