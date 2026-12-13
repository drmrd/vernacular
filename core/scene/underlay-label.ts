import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { UnderlaySceneNode } from './scene-graph'

export const underlayLabel: ElementLabel<UnderlaySceneNode> = (_node, index) =>
  numberedLabel('Underlay', index)
