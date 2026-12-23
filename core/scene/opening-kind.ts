import type { ElementKind } from '../elements/element-kind'
import { derivedByTheSceneGraph } from './derived-by-the-scene-graph'
import { openingHit } from './opening-hit'
import { openingEdit, openingHost } from './opening-edit'
import { openingLabel } from './opening-label'
import type { OpeningSceneNode } from './scene-graph'

export const OPENING_KIND_ID = 'opening'

/**
 * Doors and windows as an element kind; the scene graph still derives their nodes,
 * and the plan view still draws them (#690).
 */
export const openingKind: ElementKind<OpeningSceneNode> = {
  id: OPENING_KIND_ID,
  store: { floorList: 'openings' },
  createNodeDeriver: derivedByTheSceneGraph,
  planPrimitives: () => [],
  ...openingHit,
  ...openingEdit,
  ...openingHost,
  label: openingLabel,
}
