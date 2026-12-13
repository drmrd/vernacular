import { numberedLabel, type ElementLabel } from '../elements/element-label'
import type { RoofSceneNode } from './roof-scene-node'

export const roofLabel: ElementLabel<RoofSceneNode> = (_node, index) => numberedLabel('Roof', index)
