import { ordinalWithinKey, type ElementLabel } from '../elements/element-label'
import { humanizeElementTypeId } from '../registries/element-type-label'
import type { OpeningSceneNode } from './scene-graph'

export const openingLabel: ElementLabel<OpeningSceneNode> = (node, index, context) =>
  `${humanizeElementTypeId(node.type)} ${ordinalWithinKey(context.siblings, index, (opening) => opening.type)}`
