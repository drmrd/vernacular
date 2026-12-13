import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { PorchSceneNode } from './porch-scene-node'

export const porchLabel: ElementLabel<PorchSceneNode> = (node, index) =>
  node.name === undefined || node.name === '' ? numberedLabel('Porch', index) : node.name
