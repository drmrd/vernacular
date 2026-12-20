import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { BaySceneNode } from './bay-scene-node'

export const bayLabel: ElementLabel<BaySceneNode> = (_node, index) =>
  numberedLabel('Bay window', index)
