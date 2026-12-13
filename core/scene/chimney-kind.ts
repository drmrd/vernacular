import type { ElementKind } from '../elements/element-kind'
import { createChimneyNodeCache } from './chimney-node-cache'
import { chimneyPlanPrimitives } from './chimney-plan-primitives'
import type { ChimneySceneNode } from './chimney-scene-node'
import { chimneyHit } from './chimney-hit'
import { chimneyLabel } from './chimney-label'

export const CHIMNEY_KIND_ID = 'chimney'

/** Chimney stacks as an element kind; each stack ends above the roof over it. */
export const chimneyKind: ElementKind<ChimneySceneNode> = {
  id: CHIMNEY_KIND_ID,
  createNodeDeriver: createChimneyNodeCache,
  planPrimitives: chimneyPlanPrimitives,
  ...chimneyHit,
  label: chimneyLabel,
}
