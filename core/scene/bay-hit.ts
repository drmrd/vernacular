import { polygonHitFields, type ElementHitFields } from '../elements/element-hit'
import { expandBounds, requiredPlanBounds } from '../geometry/plan-bounds'
import { distance, midpoint } from '../geometry/point'
import { rectangleOutline } from '../geometry/turned-outlines'
import { directionAngle, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { BaySceneNode } from './bay-scene-node'

export const BAY_HIT_PRIORITY = 850

/** How far the miter of a square corner lies from the centerlines, in halves of a thickness. */
const SQUARE_CORNER_REACH = Math.SQRT2

/**
 * The ground that the bay takes out of its host wall. The facets and their windows are nodes of
 * their own that name the bay, and the floor inside the bay belongs to the room.
 */
function openStretchOutline({ outline, hostThickness }: BaySceneNode): Point[] {
  const first = outline[0] as Point
  const last = outline.at(-1) as Point
  // The angle, and not a unit vector, so a stored bay with no width still has a direction.
  const angle = directionAngle(subtract(last, first))
  const axis = { x: Math.cos(angle), y: Math.sin(angle) }
  return rectangleOutline(midpoint(first, last), axis, {
    along: distance(first, last),
    across: hostThickness,
  })
}

export const bayHit: ElementHitFields<BaySceneNode> = {
  hitPriority: BAY_HIT_PRIORITY,
  ...polygonHitFields(openStretchOutline),
  bounds: (node) => {
    const thickest = Math.max(node.hostThickness, node.values.wallThickness ?? 0)
    return expandBounds(requiredPlanBounds(node.outline), (thickest / 2) * SQUARE_CORNER_REACH)
  },
}
