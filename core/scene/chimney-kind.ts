import type { ElementKind } from '../elements/element-kind'
import { chimneyHit } from './chimney-hit'
import { chimneyEdit } from './chimney-edit'
import { chimneyLabel } from './chimney-label'
import { createChimneyNodeCache } from './chimney-node-cache'
import { chimneyPlanPrimitives } from './chimney-plan-primitives'
import { chimneyRoomCut } from './chimney-room-cut'
import type { ChimneySceneNode } from './chimney-scene-node'

export const CHIMNEY_KIND_ID = 'chimney'

/** Chimney stacks as an element kind; each stack ends above the roof over it. */
export const chimneyKind: ElementKind<ChimneySceneNode> = {
  id: CHIMNEY_KIND_ID,
  store: { projectList: 'chimneys' },
  createNodeDeriver: createChimneyNodeCache,
  planPrimitives: chimneyPlanPrimitives,
  ...chimneyHit,
  ...chimneyEdit,
  label: chimneyLabel,
  roomCut: chimneyRoomCut,
}
