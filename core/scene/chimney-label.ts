import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { ChimneySceneNode } from './chimney-scene-node'

export const chimneyLabel: ElementLabel<ChimneySceneNode> = (_node, index) =>
  numberedLabel('Chimney', index)
