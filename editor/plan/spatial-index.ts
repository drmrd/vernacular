import { expandBounds, type PlanBounds, type Point } from '../../core'

export interface IndexedEntity {
  id: string
  bounds: PlanBounds
}

export interface SpatialIndex {
  /** Ids whose stored bounds lie within `tolerance` of `point` (bounds expanded by tolerance, then point-in-bounds). */
  queryPoint(point: Point, tolerance: number): string[]
  /** Ids whose stored bounds intersect `region`. */
  queryBounds(region: PlanBounds): string[]
}

function pointInBounds(point: Point, bounds: PlanBounds): boolean {
  return (
    point.x >= bounds.min.x &&
    point.x <= bounds.max.x &&
    point.y >= bounds.min.y &&
    point.y <= bounds.max.y
  )
}

/** Two axis-aligned rectangles overlap; touching edges count as intersecting. */
function boundsIntersect(a: PlanBounds, b: PlanBounds): boolean {
  return a.min.x <= b.max.x && a.max.x >= b.min.x && a.min.y <= b.max.y && a.max.y >= b.min.y
}

/**
 * Broad-phase index over per-entity axis-aligned bounds. A correctness-first
 * linear scan answers the query interface; the design specification's quadtree
 * is an internal detail behind this contract and not yet materialized.
 */
export function buildSpatialIndex(entities: readonly IndexedEntity[]): SpatialIndex {
  return {
    queryPoint(point, tolerance) {
      return entities
        .filter((entity) => pointInBounds(point, expandBounds(entity.bounds, tolerance)))
        .map((entity) => entity.id)
    },
    queryBounds(region) {
      return entities
        .filter((entity) => boundsIntersect(entity.bounds, region))
        .map((entity) => entity.id)
    },
  }
}
