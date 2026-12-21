import type { ElementKind } from '../elements/element-kind'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import { stairHit } from './stair-hit'
import { stairEdit } from './stair-edit'
import { stairLabel } from './stair-label'
import type { StairSceneNode } from './scene-graph'

export const STAIR_KIND_ID = 'stair'

/**
 * Stairs as an element kind; the scene graph still derives their nodes,
 * and the plan view still draws them (#690).
 */
export const stairKind: ElementKind<StairSceneNode> = {
  id: STAIR_KIND_ID,
  store: { projectList: 'stairs' },
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  ...stairHit,
  ...stairEdit,
  label: stairLabel,
}
