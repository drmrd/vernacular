import { outsetPolygon, pointInPolygon } from '../geometry/polygon'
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

/** The outline pushed out by each edge's overhang. */
export function roofFootprint(roof: Roof): Point[] {
  return outsetPolygon(
    roof.outline.map((edge) => edge.start),
    roof.outline.map((edge) => overhangAt(roof, edge)),
  )
}

/** Adding zero turns a negative zero into zero, so equal normals compare equal. */
function withoutNegativeZero(vector: Point): Point {
  return { x: vector.x + 0, y: vector.y + 0 }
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
        inward: withoutNegativeZero(leftNormal(edge.start, next.start)),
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
