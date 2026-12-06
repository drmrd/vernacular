import { clipConvexPolygon, halfPlaneLeftOf, type HalfPlane } from '../geometry/convex-clip'
import { pointInPolygon } from '../geometry/polygon'
import { SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import { dot, leftNormal, subtract } from '../geometry/vector'
import type { Floor, Point } from '../model/types'
import type { Roof, RoofEdge } from '../model/roof'

/** A plan point with its height in millimeters above the host floor's finished floor. */
export interface RoofPoint {
  x: number
  y: number
  height: number
}

/** A roof with its plate height resolved. */
export interface RoofBody {
  roof: Roof
  plateHeight: number
}

/** The plane over one eave edge: plateHeight + pitch * dot(point - origin, inward). */
export interface EavePlane {
  edgeId: string
  origin: Point
  inward: Point
}

export function roofBody(roof: Roof, floor: Pick<Floor, 'defaultCeilingHeight'>): RoofBody {
  return { roof, plateHeight: roof.plateHeight ?? floor.defaultCeilingHeight }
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

const SUPPORTED_SQUARE: readonly Point[] = [
  { x: -SUPPORTED_EXTENT_MM, y: -SUPPORTED_EXTENT_MM },
  { x: SUPPORTED_EXTENT_MM, y: -SUPPORTED_EXTENT_MM },
  { x: SUPPORTED_EXTENT_MM, y: SUPPORTED_EXTENT_MM },
  { x: -SUPPORTED_EXTENT_MM, y: SUPPORTED_EXTENT_MM },
]

function outsetHalfPlane(roof: Roof, index: number): HalfPlane {
  const edge = roof.outline[index] as RoofEdge
  const next = roof.outline[(index + 1) % roof.outline.length] ?? edge
  const halfPlane = halfPlaneLeftOf(edge.start, next.start)
  const normalLength = Math.hypot(halfPlane.normal.x, halfPlane.normal.y)
  return { ...halfPlane, offset: halfPlane.offset - overhangAt(roof, edge) * normalLength }
}

/** The convex polygon shared by every outline edge's half-plane, moved out by that edge's overhang. */
export function roofFootprint(roof: Roof): Point[] {
  return roof.outline.reduce<Point[]>(
    (footprint, _edge, index) => clipConvexPolygon(footprint, outsetHalfPlane(roof, index)),
    [...SUPPORTED_SQUARE],
  )
}

/** One plane per eave edge, rising toward the inside of the roof. */
export function eavePlanes(roof: Roof): EavePlane[] {
  return roof.outline.flatMap((edge, index) => {
    if (edge.kind !== 'eave') return []
    const next = roof.outline[(index + 1) % roof.outline.length] ?? edge
    return [
      {
        edgeId: edge.id,
        origin: edge.start,
        inward: leftNormal(edge.start, next.start),
      },
    ]
  })
}

export function eavePlaneHeightAt(body: RoofBody, plane: EavePlane, point: Point): number {
  return body.plateHeight + body.roof.pitch * dot(subtract(point, plane.origin), plane.inward)
}

/** The lowest eave plane over the point, or undefined outside the footprint. */
export function roofBodyHeightAt(body: RoofBody, point: Point): number | undefined {
  if (!pointInPolygon(point, roofFootprint(body.roof))) return undefined
  return Math.min(...eavePlanes(body.roof).map((plane) => eavePlaneHeightAt(body, plane, point)))
}
