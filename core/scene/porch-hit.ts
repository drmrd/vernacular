import type { ElementHitFields } from '../elements/element-hit'
import { requiredPlanBounds } from '../geometry/plan-bounds'
import { hitNearPolygon, polygonCrossesBounds } from '../geometry/plan-hit'
import type { Point } from '../model/types'
import type { PorchSceneNode } from './porch-scene-node'
import { roofBoundingPoints } from './roof-scene-node'

export const PORCH_HIT_PRIORITY = 300

/** The deck outline, every tread, and every cheek wall: the parts of a porch that can be hit. */
function hittablePolygons(node: PorchSceneNode): Point[][] {
  const treads = node.flights.flatMap((flight) => flight.treads.map((tread) => tread.corners))
  const walls = node.flights.flatMap((flight) => flight.cheekWalls.map((wall) => wall.footprint))
  const steps = [...treads, ...walls]
  return node.deck === undefined ? steps : [node.deck.outline, ...steps]
}

export const porchHit: ElementHitFields<PorchSceneNode> = {
  hitPriority: PORCH_HIT_PRIORITY,
  bounds: (node) =>
    requiredPlanBounds([
      ...hittablePolygons(node).flat(),
      ...(node.roof === undefined ? [] : roofBoundingPoints(node.roof)),
    ]),
  hitTest: (node, point, tolerance) => {
    const distances = hittablePolygons(node)
      .map((polygon) => hitNearPolygon(point, polygon, tolerance))
      .filter((distance) => distance !== null)
    return distances.length === 0 ? null : Math.min(...distances)
  },
  crossesRect: (node, rect) =>
    hittablePolygons(node).some((polygon) => polygonCrossesBounds(polygon, rect)),
}
