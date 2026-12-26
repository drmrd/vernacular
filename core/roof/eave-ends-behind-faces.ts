import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance } from '../geometry/point'
import type { Segment, SegmentSpan } from '../geometry/segment-parts'
import { onOneLine, snappedPointBetween } from '../geometry/tolerance'
import { dot, subtract, unit } from '../geometry/vector'
import type { Point } from '../model/types'
import { atHeight, type RoofPoint } from './roof-body'
import type { RoofEaveEnd, RoofEaveEndCorners, RoofEaves } from './roof-eaves'

export type BoxFaces = Pick<RoofEaves, 'fascias' | 'eaveEnds'>

/**
 * The other segment's ends as fractions along the segment, when the two lie on one line. `from` is
 * more than `to` when they run in opposite directions.
 */
export function fractionsAlong(segment: Segment, other: Segment): SegmentSpan | undefined {
  if (!onOneLine(segment.from, segment.to, other.from, other.to)) return undefined
  const direction = subtract(segment.to, segment.from)
  const fractionAt = (point: Point): number =>
    dot(subtract(point, segment.from), direction) / dot(direction, direction)
  return { from: fractionAt(other.from), to: fractionAt(other.to) }
}

/**
 * The bottom edge of the upright face, which has the outside of the box to its right. Only for a face
 * with a level foot: a whole one, before `partsNotCoveredBy` cuts it.
 */
export function footOf([first, second, third, fourth]: RoofEaveEndCorners): Segment {
  return first.height < third.height ? { from: first, to: second } : { from: third, to: fourth }
}

/** Whether the two upright faces stand on one line and face the same way. */
export function shareLineAndFacing(first: RoofEaveEndCorners, second: RoofEaveEndCorners): boolean {
  const fractions = fractionsAlong(footOf(first), footOf(second))
  return fractions !== undefined && fractions.from < fractions.to
}

/** The faces that an `end` of another body gives way to: the fascias and the returns. */
export function facesThatEndsGiveWayTo({ fascias, eaveEnds }: BoxFaces): RoofEaveEndCorners[] {
  return [
    ...fascias.map(
      ({ from, to, bottom, top }): RoofEaveEndCorners => [
        atHeight(from, bottom),
        atHeight(to, bottom),
        atHeight(to, top),
        atHeight(from, top),
      ],
    ),
    ...eaveEnds.filter(({ kind }) => kind === 'return').map(({ corners }) => corners),
  ]
}

/** The upright face as seen from outside: x runs along the foot from its start, and y is the height. */
function seenFromOutside({ from, to }: Segment, corners: RoofEaveEndCorners): Point[] {
  const direction = unit(subtract(to, from))
  return corners.map((corner) => ({ x: dot(subtract(corner, from), direction), y: corner.height }))
}

/** The convex polygon as quads that fan out from its first corner; a triangle repeats its last one. */
function quadsOf(corners: readonly RoofPoint[]): RoofEaveEndCorners[] {
  const [first, second, third, fourth = third, ...rest] = corners
  if (!first || !second || !third || !fourth) return []
  return [[first, second, third, fourth], ...quadsOf([first, fourth, ...rest])]
}

/** The parts of the eave end that no given face on its line, facing the same way, lies on. */
export function partsNotCoveredBy(
  eaveEnd: RoofEaveEnd,
  faces: readonly RoofEaveEndCorners[],
): RoofEaveEnd[] {
  const covering = faces.filter((face) => shareLineAndFacing(eaveEnd.corners, face))
  if (covering.length === 0) return [eaveEnd]
  const foot = footOf(eaveEnd.corners)
  const length = distance(foot.from, foot.to)
  const cornerAt = ({ x, y }: Point): RoofPoint =>
    atHeight(snappedPointBetween(foot.from, foot.to, x / length), y)
  return subtractConvexPolygons(
    seenFromOutside(foot, eaveEnd.corners),
    covering.map((face) => seenFromOutside(foot, face)),
  )
    .flatMap((part) => quadsOf(part.map(cornerAt)))
    .map((corners) => ({ ...eaveEnd, corners }))
}
