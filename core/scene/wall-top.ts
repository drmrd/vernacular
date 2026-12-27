import { clipConvexPolygon, clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { convexHull } from '../geometry/convex-hull'
import { nextOf } from '../geometry/convex-loop-rules'
import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygon, subtractConvexPolygons } from '../geometry/convex-subtract'
import { LENGTH_TOLERANCE_MM, snapToDerivedGrid } from '../geometry/tolerance'
import { crossProduct, dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { atHeight, type RoofPoint } from '../roof/roof-body'
import { heightPlaneAt, type HeightPlane } from '../roof/roof-hidden-regions'
import type { WallCover } from '../roof/wall-cover'

/** A convex counterclockwise region of the ground where the wall ends at the plane. */
interface Cut {
  region: Point[]
  plane: HeightPlane
}

/**
 * The plane of a flat piece of either winding. It sums over the triangles between the origin, one
 * of the corners, and each edge, so a short edge does not decide the slope.
 */
export function planeOf(piece: readonly RoofPoint[], origin: RoofPoint): HeightPlane {
  let doubleArea = 0
  let slopeX = 0
  let slopeY = 0
  for (const [index, corner] of piece.entries()) {
    const next = nextOf(piece, index, corner)
    const from = subtract(corner, origin)
    const to = subtract(next, origin)
    const fromRise = corner.height - origin.height
    const toRise = next.height - origin.height
    doubleArea += crossProduct(from, to)
    slopeX += fromRise * to.y - toRise * from.y
    slopeY += toRise * from.x - fromRise * to.x
  }
  const gradient = { x: slopeX / doubleArea, y: slopeY / doubleArea }
  return { base: origin.height - dot(origin, gradient), gradient }
}

/**
 * The part of the region where the plane is below the other one. The crossing line splits the
 * region only where the planes part by more than the length tolerance on both of its sides, so
 * rounding noise makes no split; two planes that never part by more count as equal, not as below.
 */
function whereBelow(region: Point[], plane: HeightPlane, other: HeightPlane): Point[] {
  const gaps = region.map((point) => heightPlaneAt(other, point) - heightPlaneAt(plane, point))
  if (gaps.every((gap) => gap <= LENGTH_TOLERANCE_MM)) return []
  if (gaps.every((gap) => gap >= -LENGTH_TOLERANCE_MM)) return region
  return clipConvexPolygon(region, {
    normal: subtract(other.gradient, plane.gradient),
    offset: plane.base - other.base,
  })
}

/** What the piece alone cuts from the convex ground; nothing where it is too thin to have a plane. */
function cutsUnder(piece: readonly RoofPoint[], ground: Point[], flat: HeightPlane): Cut[] {
  const [origin] = piece
  const outline = convexHull(piece)
  if (origin === undefined || outline.length === 0) return []
  const plane = planeOf(piece, origin)
  const covered = clipToHalfPlanes(ground, insideHalfPlanes(outline))
  // The hull drops a near-zero edge a clip leaves, whose half-plane would face a noise direction.
  const region = convexHull(whereBelow(covered, plane, flat))
  return region.length === 0 ? [] : [{ region, plane }]
}

/**
 * The cuts with one more, the lower one kept wherever two overlap and the earlier one where they
 * are equal. Each overlap is settled once for both sides, so the result has no gap and no overlap.
 */
function withLowerKept(cuts: readonly Cut[], added: Cut): Cut[] {
  const lost: Point[][] = []
  const kept = cuts.flatMap(({ region, plane }) => {
    const overlap = clipToHalfPlanes(region, insideHalfPlanes(added.region))
    const won = whereBelow(overlap, added.plane, plane)
    lost.push(...subtractConvexPolygon(overlap, won))
    return subtractConvexPolygon(region, won).map((rest) => ({ region: rest, plane }))
  })
  const unclaimed = subtractConvexPolygons(added.region, lost)
  return [...kept, ...unclaimed.map((region) => ({ region, plane: added.plane }))]
}

function topOverConvex(ground: Point[], flatHeight: number, pieces: WallCover): RoofPoint[][] {
  const flat = { base: flatHeight, gradient: { x: 0, y: 0 } }
  const cuts = pieces.flatMap((piece) => cutsUnder(piece, ground, flat))
  const flatRegions = subtractConvexPolygons(
    ground,
    cuts.map(({ region }) => region),
  )
  const cutParts = cuts
    .reduce(withLowerKept, [])
    .map(({ region, plane }) =>
      region.map((point) =>
        atHeight(point, Math.min(flatHeight, snapToDerivedGrid(heightPlaneAt(plane, point)))),
      ),
    )
  return [
    ...flatRegions.map((region) => region.map((point) => atHeight(point, flatHeight))),
    ...cutParts,
  ]
}

/**
 * The top of a wall over a simple polygon of ground, under flat roof pieces that are each convex:
 * the flat height, or the lowest piece where one is below it (ADR-0297). The parts are convex and
 * counterclockwise and tile the polygon. A flat part has every corner at exactly `flatHeight`; a
 * cut part has at least one corner below it, which is how a caller tells the two apart.
 */
export function wallTopOver(
  polygon: Point[],
  flatHeight: number,
  pieces: WallCover,
): RoofPoint[][] {
  return convexParts(polygon).flatMap((ground) => topOverConvex(ground, flatHeight, pieces))
}
