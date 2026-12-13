import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { DimensionSceneNode } from './scene-graph'

export const dimensionLabel: ElementLabel<DimensionSceneNode> = (_node, index) =>
  numberedLabel('Dimension', index)
