import type { PlanBounds } from '../geometry/plan-bounds'
import type { Point } from '../model/types'
import type { ElementSceneNode } from './element-scene-node'

/**
 * The plan hit fields of one element kind. Each kind exports one object of this shape from its
 * own `*-hit.ts` file.
 *
 * `hitPriority` scale, higher wins: things standing on the floor (1000), things set in or
 * through a wall (900, 800), walls (700), annotations (600), lines above the cut (500), built
 * areas (400, 300), rooms (200), the backdrop (100). The values are furniture 1000, opening 900,
 * chimney 800, wall 700, dimension 600, roof 500, stair 400, porch 300, room 200, underlay 100.
 */
export interface ElementHitFields<Node extends ElementSceneNode = ElementSceneNode> {
  /** Higher wins. See the scale above. */
  readonly hitPriority: number
  /**
   * The box around everything the element has in the plan. A node always has at least one point
   * there: a kind's deriver gives no node for an element with nothing to place.
   */
  bounds(node: Node): PlanBounds
  /** Millimeters from the point to the element, 0 inside an area, `null` for a miss. */
  hitTest(node: Node, point: Point, tolerance: number): number | null
  /** True when the element shares any part with the rectangle. */
  crossesRect(node: Node, rect: PlanBounds): boolean
}
