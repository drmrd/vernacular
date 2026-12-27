import * as THREE from 'three'

import {
  openingStoneStates,
  outdoorFaces,
  type OpeningSceneNode,
  type OpeningStone,
  type OpeningStoneState,
  type WallSceneNode,
} from '../../core'
import { buildOpeningFill } from '../scene/opening-fill-builder'
import { buildOpeningStones } from '../scene/opening-stone-builder'
import type { ElementBuilder, FloorBuildContext } from './element-builder'
import { perNodeBuilder } from './per-node-builder'

type OpeningStoneStates = ReadonlyMap<string, OpeningStoneState>

function stoneStatesOf(context: FloorBuildContext): OpeningStoneStates {
  const { planGeometry, paint } = context
  if (planGeometry === undefined) return new Map()
  return openingStoneStates({
    floorId: planGeometry.floorId,
    walls: context.nodesOf<WallSceneNode>('wall'),
    openings: context.nodesOf<OpeningSceneNode>('opening'),
    faces: outdoorFaces(planGeometry),
    paint,
  })
}

/** The stones of a floor, found once for each build of it, which has one context for every node. */
const statesByContext = new WeakMap<FloorBuildContext, OpeningStoneStates>()

function stonesOf(node: OpeningSceneNode, context: FloorBuildContext): readonly OpeningStone[] {
  const states = statesByContext.get(context) ?? stoneStatesOf(context)
  statesByContext.set(context, states)
  return states.get(node.id)?.stones ?? []
}

/**
 * The fill of an opening, in a group beside its stones when it has any. A door leaf or a sash moves
 * the group with the name of the opening, so the stones stay out of that group. The outer group
 * carries the entity id too, because the near-wall fade takes the first object that has it.
 */
function buildOpening(node: OpeningSceneNode, context: FloorBuildContext): THREE.Group {
  const fill = buildOpeningFill(node, context.materials)
  const stones = stonesOf(node, context)
  if (stones.length === 0) return fill
  const group = new THREE.Group()
  group.userData.entityId = node.id
  group.add(fill, ...buildOpeningStones(node, stones, context.materials))
  return group
}

export const openingBuilder: ElementBuilder<OpeningSceneNode> = perNodeBuilder<OpeningSceneNode>({
  kind: 'opening',
  build: buildOpening,
  // A room drawn against the outside of the wall changes the stones, but not the node.
  stamp: (node, context) => JSON.stringify(stonesOf(node, context)),
})
