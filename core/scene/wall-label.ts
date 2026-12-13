import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { WallSceneNode } from './scene-graph'

export const wallLabel: ElementLabel<WallSceneNode> = (_node, index) => numberedLabel('Wall', index)
