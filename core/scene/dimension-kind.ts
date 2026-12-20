import type { ElementKind } from '../elements/element-kind'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import { dimensionHit } from './dimension-hit'
import { dimensionEdit } from './dimension-edit'
import { dimensionLabel } from './dimension-label'
import type { DimensionSceneNode } from './scene-graph'

export const DIMENSION_KIND_ID = 'dimension'

/**
 * Dimensions as an element kind; the scene graph still derives their nodes,
 * and the plan view still draws them (#690).
 */
export const dimensionKind: ElementKind<DimensionSceneNode> = {
  id: DIMENSION_KIND_ID,
  store: { floorList: 'dimensions' },
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  ...dimensionHit,
  ...dimensionEdit,
  label: dimensionLabel,
}
