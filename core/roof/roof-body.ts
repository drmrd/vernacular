import { clipConvexPolygon, type HalfPlane } from '../geometry/convex-clip'
import { pointInPolygon } from '../geometry/polygon'
import { SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract } from '../geometry/vector'
import type { Floor, Point } from '../model/types'
import type { Roof, RoofEdge } from '../model/roof'

/** A plan point with its height in millimeters above the host floor's finished floor. */
export interface RoofPoint {
  x: number
  y: number
  height: number
}

/** The plan point at the height. */
export function atHeight({ x, y }: Point, height: number): RoofPoint {
  return { x, y, height }
}

/** A roof with its plate height resolved. */
export interface RoofBody {
  roof: Roof
  plateHeight: number
}

/**
 * A roof plane over one eave edge: plateHeight + rise + pitch * dot(point - origin, inward). The
 * tier counts the breaks below the plane; a lower plane leaves it out. A plane above a break keeps
 * the edge id of the eave below it, though it no longer sits over that eave.
 */
export interface EdgePlane {
  edgeId: string
  deck?: undefined
  origin: Point
  inward: Point
  pitch: number
  rise: number
  tier?: number
}

/**
 * The one level plane above a break with no pitch. It belongs to no edge and rises in no direction,
 * so its `origin` and `inward` are zero and its height is plateHeight + rise everywhere.
 */
export interface DeckPlane {
  edgeId?: undefined
  deck: true
  origin: Point
  inward: Point
  pitch: 0
  rise: number
  tier: number
}

/** A plane of the roof surface. */
export type RoofBodyPlane = EdgePlane | DeckPlane

/** The height of the roof's plate above the finished floor of its floor. */
export function roofPlateHeight(roof: Roof, floor: Pick<Floor, 'defaultCeilingHeight'>): number {
  return roof.plateHeight ?? floor.defaultCeilingHeight
}

/** Whether the roof's plate sits below the walls of its floor, so the room ceilings show through the roof. */
export function roofPlateBelowWalls(
  roof: Roof,
  floor: Pick<Floor, 'defaultCeilingHeight'>,
): boolean {
  return roofPlateHeight(roof, floor) < floor.defaultCeilingHeight
}

export function roofBody(roof: Roof, floor: Pick<Floor, 'defaultCeilingHeight'>): RoofBody {
  return { roof, plateHeight: roofPlateHeight(roof, floor) }
}

function overhangAt(roof: Roof, edge: RoofEdge): number {
  switch (edge.kind) {
    case 'eave':
      return roof.overhang
    case 'gable':
      return roof.rakeOverhang
    case 'abutting':
      return 0
  }
}

/** The counterclockwise square of the given half side, centered on the origin. */
export function centeredSquare(halfSideMm: number): readonly Point[] {
  return [
    { x: -halfSideMm, y: -halfSideMm },
    { x: halfSideMm, y: -halfSideMm },
    { x: halfSideMm, y: halfSideMm },
    { x: -halfSideMm, y: halfSideMm },
  ]
}

export const SUPPORTED_SQUARE: readonly Point[] = centeredSquare(SUPPORTED_EXTENT_MM)

/** The edge after this one, wrapping around the outline; `edge` itself only satisfies the type checker. */
export function nextEdge(roof: Roof, index: number, edge: RoofEdge): RoofEdge {
  return roof.outline[(index + 1) % roof.outline.length] ?? edge
}

/** The plan points on the inner side of the edge's line, moved out by the edge's overhang. */
export function outsetHalfPlane(roof: Roof, edge: RoofEdge, index: number): HalfPlane {
  const normal = leftNormal(edge.start, nextEdge(roof, index, edge).start)
  return { normal, offset: dot(edge.start, normal) - overhangAt(roof, edge) }
}

/**
 * The convex counterclockwise polygon where every outline edge's half-plane, moved out by that
 * edge's overhang, overlaps. Its corners do not match the outline's corners by index. A corner at
 * a near-straight bend is ill-conditioned along the line: the region is exact to about 6e-6 mm,
 * but the corner can sit about 2 mm from the matching face or fascia corner, so callers compare
 * regions, not corners. The result is cut to `bounds`, which defaults to the supported square.
 */
export function roofFootprint(roof: Roof, bounds: readonly Point[] = SUPPORTED_SQUARE): Point[] {
  return roof.outline.reduce<Point[]>(
    (footprint, edge, index) => clipConvexPolygon(footprint, outsetHalfPlane(roof, edge, index)),
    [...bounds],
  )
}

/** One plane per eave edge, rising toward the inside of the roof. */
export function eavePlanes(roof: Roof): EdgePlane[] {
  return roof.outline.flatMap((edge, index) => {
    if (edge.kind !== 'eave') return []
    return [
      {
        edgeId: edge.id,
        origin: edge.start,
        inward: leftNormal(edge.start, nextEdge(roof, index, edge).start),
        pitch: roof.pitch,
        rise: 0,
      },
    ]
  })
}

function deckPlane(rise: number, tier: number): DeckPlane {
  return { deck: true, origin: { x: 0, y: 0 }, inward: { x: 0, y: 0 }, pitch: 0, rise, tier }
}

/**
 * The planes of the roof surface: the lower plane of each eave edge in outline order, then, for
 * each break, one plane per eave edge in the same order, with its origin on that break's line (the
 * summed run of the slopes below, in from the eave). A break with no pitch above it gives one deck
 * plane instead and ends the list: nothing lies above a deck, so a later break gives no plane.
 *
 * The breaks rise, as `checkedRoof` ensures today with one break.
 */
export function roofBodyPlanes(roof: Roof): RoofBodyPlane[] {
  const lowerPlanes = eavePlanes(roof)
  const planes: RoofBodyPlane[] = [...lowerPlanes]
  let previousBreakRun = 0
  let previousPitch = roof.pitch
  let previousRise = 0
  for (const [index, roofBreak] of (roof.profile?.breaks ?? []).entries()) {
    if (roofBreak.pitchAbove === 0) return [...planes, deckPlane(roofBreak.height, index + 1)]
    const breakRun = previousBreakRun + (roofBreak.height - previousRise) / previousPitch
    const tierPlanes = lowerPlanes.map((plane) => ({
      ...plane,
      origin: shift(plane.origin, plane.inward, breakRun),
      pitch: roofBreak.pitchAbove,
      rise: roofBreak.height,
      tier: index + 1,
    }))
    planes.push(...tierPlanes)
    previousBreakRun = breakRun
    previousPitch = roofBreak.pitchAbove
    previousRise = roofBreak.height
  }
  return planes
}

export function eavePlaneHeightAt(body: RoofBody, plane: RoofBodyPlane, point: Point): number {
  return (
    body.plateHeight + plane.rise + plane.pitch * dot(subtract(point, plane.origin), plane.inward)
  )
}

/** The height of the lowest of the eave planes over the point. */
export function lowestEavePlaneHeightAt(
  body: RoofBody,
  planes: readonly RoofBodyPlane[],
  point: Point,
): number {
  return Math.min(...planes.map((plane) => eavePlaneHeightAt(body, plane, point)))
}

/** The lowest roof body plane over the point, or undefined outside the footprint. */
export function roofBodyHeightAt(body: RoofBody, point: Point): number | undefined {
  if (!pointInPolygon(point, roofFootprint(body.roof))) return undefined
  return lowestEavePlaneHeightAt(body, roofBodyPlanes(body.roof), point)
}
