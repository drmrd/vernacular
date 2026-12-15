import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import type { Porch } from '../model/porch'
import { floorAboveOf } from '../model/floor-above'
import { resolveGradeElevation } from '../model/site'
import type { Project } from '../model/types'
import { acceptedPorch } from '../porch/porch-rules'
import { placedRoofBodies } from '../roof/placed-roof-bodies'
import {
  footprintBoundsByBody,
  joinedBodiesOf,
  overlappingBodiesOf,
  sameOverlapping,
  type OverlappingBody,
} from './overlapping-roof-bodies'
import { porchHit } from './porch-hit'
import { porchEdit } from './porch-edit'
import { porchLabel } from './porch-label'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { porchSceneNodeOf, type PorchNodeContext, type PorchSceneNode } from './porch-scene-node'
import { sameItems } from './same-items'

export const PORCH_KIND_ID = 'porch'

interface CachedPorchNode {
  porch: Porch
  floorId: string
  floorElevation: number
  defaultCeilingHeight: number
  gradeElevation: number
  floorAboveId: string | undefined
  overlapping: readonly OverlappingBody[]
  node: PorchSceneNode
}

/** A porch's node context with the bodies whose footprint boxes overlap the porch roof's. */
interface PorchAmongBodies extends PorchNodeContext {
  overlapping: readonly OverlappingBody[]
}

/**
 * Whether `cached` was built from what the node reads: the same porch object, the floor's id,
 * elevation, and ceiling height, grade, and the floor above, by value, and the same overlapping
 * bodies.
 */
function isCurrent(cached: CachedPorchNode, porch: Porch, context: PorchAmongBodies): boolean {
  const { floor, gradeElevation } = context
  return (
    cached.porch === porch &&
    cached.floorId === floor.id &&
    cached.floorElevation === floor.elevation &&
    cached.defaultCeilingHeight === floor.defaultCeilingHeight &&
    cached.gradeElevation === gradeElevation &&
    cached.floorAboveId === context.floorAboveId &&
    sameOverlapping(cached.overlapping, context.overlapping)
  )
}

/** The porch's cache entry, reusing `cached` while the porch and its context are unchanged. */
function memoizedPorchNode(
  cached: CachedPorchNode | undefined,
  porch: Porch,
  context: PorchAmongBodies,
): CachedPorchNode | undefined {
  if (cached !== undefined && isCurrent(cached, porch, context)) return cached
  const accepted = acceptedPorch(porch)
  if (accepted === undefined) return undefined
  const { floor, gradeElevation, floorAboveId, overlapping } = context
  return {
    porch,
    floorId: floor.id,
    floorElevation: floor.elevation,
    defaultCeilingHeight: floor.defaultCeilingHeight,
    gradeElevation,
    floorAboveId,
    overlapping,
    node: porchSceneNodeOf(porch, accepted, context),
  }
}

function createPorchNodeDeriver(): NodeDeriver<PorchSceneNode> {
  let cache = new Map<string, CachedPorchNode>()
  let previous: readonly PorchSceneNode[] = []
  return (project: Project) => {
    const gradeElevation = resolveGradeElevation(project.site)
    const seen = new Map<string, CachedPorchNode>()
    const bodies = placedRoofBodies(project)
    const footprintBounds = footprintBoundsByBody(bodies)
    const nodes = project.floors.flatMap((floor) => {
      const floorAboveId = floorAboveOf(project.floors, floor)
      return (floor.porches ?? []).flatMap((porch) => {
        const joined = joinedBodiesOf(bodies, porch)
        const overlapping = overlappingBodiesOf(joined, footprintBounds)
        const entry = memoizedPorchNode(cache.get(porch.id), porch, {
          floor,
          gradeElevation,
          ...(floorAboveId === undefined ? {} : { floorAboveId }),
          ...(joined === undefined ? {} : { joined }),
          overlapping,
        })
        if (entry === undefined) return []
        seen.set(porch.id, entry)
        return [entry.node]
      })
    })
    cache = seen
    previous = sameItems(previous, nodes) ? previous : nodes
    return previous
  }
}

/** Porches as an element kind: one node for each porch the rules accept, in floor order. */
export const porchKind: ElementKind<PorchSceneNode> = {
  id: PORCH_KIND_ID,
  createNodeDeriver: createPorchNodeDeriver,
  planPrimitives: porchPlanPrimitives,
  ...porchHit,
  ...porchEdit,
  label: porchLabel,
}
