import type { ElementKind } from '../elements/element-kind'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import { furnitureHit } from './furniture-hit'
import { furnitureEdit } from './furniture-edit'
import { furnitureLabel } from './furniture-label'
import type { FurnitureSceneNode } from './scene-graph'

export const FURNITURE_KIND_ID = 'furniture'

/**
 * Furniture as an element kind; the scene graph still derives its nodes,
 * and the plan view still draws it (#690).
 */
export const furnitureKind: ElementKind<FurnitureSceneNode> = {
  id: FURNITURE_KIND_ID,
  store: { floorList: 'furniture' },
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  ...furnitureHit,
  ...furnitureEdit,
  label: furnitureLabel,
}
