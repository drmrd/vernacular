import { polygonHitFields } from '../elements/element-hit'
import type { ElementKind } from '../elements/element-kind'
import { numberedLabel } from '../elements/element-label'
import { bayEdit, bayHost } from './bay-edit'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'

export const BAY_KIND_ID = 'bay'

export const BAY_HIT_PRIORITY = 850

/** Bay windows as an element kind. It derives no node yet, so no view draws or hits a bay (#1544). */
export const bayKind: ElementKind = {
  id: BAY_KIND_ID,
  store: { floorList: 'bays' },
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  hitPriority: BAY_HIT_PRIORITY,
  ...polygonHitFields(() => []),
  ...bayEdit,
  ...bayHost,
  label: (_node, index) => numberedLabel('Bay window', index),
}
