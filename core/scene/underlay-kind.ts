import type { ElementKind } from '../elements/element-kind'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import { underlayHit } from './underlay-hit'
import { underlayEdit } from './underlay-edit'
import { underlayLabel } from './underlay-label'
import type { UnderlaySceneNode } from './scene-graph'

export const UNDERLAY_KIND_ID = 'underlay'

/**
 * Underlays as an element kind; the scene graph still derives their nodes,
 * and the plan view still draws them (#690).
 */
export const underlayKind: ElementKind<UnderlaySceneNode> = {
  id: UNDERLAY_KIND_ID,
  store: { floorList: 'underlays' },
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  ...underlayHit,
  ...underlayEdit,
  label: underlayLabel,
}
