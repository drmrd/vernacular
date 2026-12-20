import type { ElementKind } from '../elements/element-kind'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import { wallHit } from './wall-hit'
import { wallEdit } from './wall-edit'
import { wallLabel } from './wall-label'
import type { WallSceneNode } from './scene-graph'

export const WALL_KIND_ID = 'wall'

/**
 * Walls as an element kind; the scene graph still derives their nodes,
 * and the plan view still draws them (#690).
 */
export const wallKind: ElementKind<WallSceneNode> = {
  id: WALL_KIND_ID,
  store: { floorList: 'walls' },
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  ...wallHit,
  ...wallEdit,
  label: wallLabel,
}
