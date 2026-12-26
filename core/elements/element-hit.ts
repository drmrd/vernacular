import { requiredPlanBounds, type PlanBounds } from '../geometry/plan-bounds'
import {
  hitInsidePolygon,
  hitNearSegments,
  polygonCrossesBounds,
  segmentCrossesBounds,
} from '../geometry/plan-hit'
import type { Point } from '../model/types'
import type { ElementSceneNode } from './element-scene-node'

/**
 * The plan hit fields of one element kind. Each kind exports one object of this shape from its
 * own `*-hit.ts` file.
 *
 * `hitPriority` scale, higher wins: things standing on the floor (1000), things set in or
 * through a wall (900, 850, 800), walls (700), annotations (600), lines above the cut (500), built
 * areas (400, 300), rooms (200), the backdrop (100).
 */
export interface ElementHitFields<Node extends ElementSceneNode = ElementSceneNode> {
  /** Higher wins. See the scale above. */
  readonly hitPriority: number
  /**
   * The box around everything the element has in the plan. A node always has at least one point
   * there: a kind's deriver gives no node for an element with nothing to place.
   */
  bounds(node: Node): PlanBounds
  /**
   * The box around every point that `hitTest` can hit, without the tolerance; absent when that is
   * `bounds`.
   */
  hitBounds?(node: Node): PlanBounds
  /** Millimeters from the point to the element, 0 inside an area, `null` for a miss. */
  hitTest(node: Node, point: Point, tolerance: number): number | null
  /**
   * Millimeters from the point past the nearer end of the element, negative within its ends. Of two
   * hits at the same distance the smaller value wins. Absent for a kind without ends, which counts
   * as 0.
   */
  distancePastEnd?(node: Node, point: Point): number
  /** True when the element shares any part with the rectangle. */
  crossesRect(node: Node, rect: PlanBounds): boolean
}

type PlanSegment = readonly [Point, Point]

/** The hit fields of a kind whose element is one solid polygon: a hit is anywhere inside it. */
export function polygonHitFields<Node extends ElementSceneNode>(
  footprintOf: (node: Node) => readonly Point[],
): Omit<ElementHitFields<Node>, 'hitPriority'> {
  return {
    bounds: (node) => requiredPlanBounds(footprintOf(node)),
    hitTest: (node, point) => hitInsidePolygon(point, footprintOf(node)),
    crossesRect: (node, rect) => polygonCrossesBounds(footprintOf(node), rect),
  }
}

/** The hit fields of a kind whose element is a set of line segments: a hit is within tolerance. */
export function segmentHitFields<Node extends ElementSceneNode>(
  segmentsOf: (node: Node) => readonly PlanSegment[],
): Omit<ElementHitFields<Node>, 'hitPriority'> {
  return {
    bounds: (node) => requiredPlanBounds(segmentsOf(node).flat()),
    hitTest: (node, point, tolerance) => hitNearSegments(point, segmentsOf(node), tolerance),
    crossesRect: (node, rect) =>
      segmentsOf(node).some(([start, end]) => segmentCrossesBounds(start, end, rect)),
  }
}
