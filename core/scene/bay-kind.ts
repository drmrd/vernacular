import { polygonHitFields } from '../elements/element-hit'
import type { ElementKind } from '../elements/element-kind'
import { bayEdit, bayHost } from './bay-edit'
import { bayLabel } from './bay-label'
import { createBayNodeCache } from './bay-node-cache'
import { BAY_KIND_ID } from './bay-node-id'
import { bayPlanPrimitives } from './bay-plan-primitives'
import type { BaySceneNode } from './bay-scene-node'

export { BAY_KIND_ID }

export const BAY_HIT_PRIORITY = 850

/** Bay windows as an element kind: one node for each bay, drawn or set aside. */
export const bayKind: ElementKind<BaySceneNode> = {
  id: BAY_KIND_ID,
  store: { floorList: 'bays' },
  createNodeDeriver: createBayNodeCache,
  planPrimitives: bayPlanPrimitives,
  hitPriority: BAY_HIT_PRIORITY,
  ...polygonHitFields((node) => node.outline),
  ...bayEdit,
  ...bayHost,
  label: bayLabel,
}
