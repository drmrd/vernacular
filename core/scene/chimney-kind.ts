import type { ElementKind } from '../elements/element-kind'
import { createChimneyNodeCache } from './chimney-node-cache'
import type { ChimneySceneNode } from './chimney-scene-node'

export const CHIMNEY_KIND_ID = 'chimney'

/** Chimney stacks as an element kind. No roof is found yet, so no stack reads as under a roof. */
export const chimneyKind: ElementKind<ChimneySceneNode> = {
  id: CHIMNEY_KIND_ID,
  createNodeDeriver: () => {
    const chimneyNodesOf = createChimneyNodeCache()
    return (project) => chimneyNodesOf(project)
  },
}
