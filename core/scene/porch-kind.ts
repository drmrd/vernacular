import { bayGrounds } from '../bay/bay-ground'
import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import { cornersOf } from '../geometry/convex-loop-rules'
import { planBoundsOf, planBoundsOverlap } from '../geometry/plan-bounds'
import type { Porch } from '../model/porch'
import { resolveGradeElevation } from '../model/site'
import { standsOverStory } from '../model/story-below'
import type { Point } from '../model/types'
import { acceptedPorch } from '../porch/porch-rules'
import {
  placedBodiesOfContext,
  porchRoofSurroundingsOf,
  sameOverlapping,
  type OverlappingBody,
} from './overlapping-roof-bodies'
import { porchHit } from './porch-hit'
import { porchEdit } from './porch-edit'
import { porchLabel } from './porch-label'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { wallCoverLimitsNear } from './porch-roof-node'
import { porchSceneNodeOf, type PorchNodeContext, type PorchSceneNode } from './porch-scene-node'
import { sameItems } from './same-items'

export const PORCH_KIND_ID = 'porch'

type Grounds = readonly (readonly Point[])[]

interface CachedPorchNode {
  porch: Porch
  floorId: string
  floorElevation: number
  defaultCeilingHeight: number
  gradeElevation: number
  overStory: boolean
  floorAboveId: string | undefined
  overlapping: readonly OverlappingBody[]
  roofLimits: string
  bayGrounds: Grounds
  node: PorchSceneNode
}

/** A porch's node context with the bodies whose footprint boxes overlap those of its roof bodies. */
interface PorchAmongBodies extends PorchNodeContext {
  overStory: boolean
  overlapping: readonly OverlappingBody[]
  /**
   * Where the walls of the floor end the surface that the porch roof and the roofs near it put over
   * walls, as a key.
   */
  roofLimits: string
  bayGrounds: Grounds
}

/** The grounds whose box meets the box of the porch, the only ones that can lie in it. */
function groundsNear(porch: Porch, grounds: Grounds): Grounds {
  const porchBounds = planBoundsOf(cornersOf(porch.outline))
  return grounds.filter((ground) => {
    const bounds = planBoundsOf(ground)
    return porchBounds !== null && bounds !== null && planBoundsOverlap(porchBounds, bounds)
  })
}

function sameGrounds(first: Grounds, second: Grounds): boolean {
  return JSON.stringify(first) === JSON.stringify(second)
}

/**
 * Whether `cached` was built from what the node reads: the same porch object, the floor's id,
 * elevation, and ceiling height, grade, whether the floor stands over another story, the floor
 * above, and the walls that the roof and the roofs near it end against, by value, the same
 * overlapping bodies, and the same grounds of bays.
 */
function isCurrent(cached: CachedPorchNode, porch: Porch, context: PorchAmongBodies): boolean {
  const { floor, gradeElevation } = context
  return (
    cached.porch === porch &&
    cached.floorId === floor.id &&
    cached.floorElevation === floor.elevation &&
    cached.defaultCeilingHeight === floor.defaultCeilingHeight &&
    cached.gradeElevation === gradeElevation &&
    cached.overStory === context.overStory &&
    cached.floorAboveId === context.floorAboveId &&
    cached.roofLimits === context.roofLimits &&
    sameOverlapping(cached.overlapping, context.overlapping) &&
    sameGrounds(cached.bayGrounds, context.bayGrounds)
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
  const { floor, gradeElevation, overStory, floorAboveId, overlapping, roofLimits } = context
  return {
    porch,
    floorId: floor.id,
    floorElevation: floor.elevation,
    defaultCeilingHeight: floor.defaultCeilingHeight,
    gradeElevation,
    overStory,
    floorAboveId,
    overlapping,
    roofLimits,
    bayGrounds: context.bayGrounds,
    node: porchSceneNodeOf(porch, accepted, context),
  }
}

function createPorchNodeDeriver(): NodeDeriver<PorchSceneNode> {
  let cache = new Map<string, CachedPorchNode>()
  let previous: readonly PorchSceneNode[] = []
  return (project, context) => {
    const gradeElevation = resolveGradeElevation(project.site)
    const seen = new Map<string, CachedPorchNode>()
    const among = placedBodiesOfContext(project, context)
    const nodes = project.floors.flatMap((floor) => {
      const grounds = bayGrounds(floor)
      return (floor.porches ?? []).flatMap((porch) => {
        const { floorAboveId, joined, overlapping } = porchRoofSurroundingsOf(among, floor, porch)
        const entry = memoizedPorchNode(cache.get(porch.id), porch, {
          floor,
          gradeElevation,
          overStory: standsOverStory(project.floors, floor, gradeElevation),
          ...(floorAboveId === undefined ? {} : { floorAboveId }),
          joined,
          overlapping,
          roofLimits: JSON.stringify(
            joined.map((body) => wallCoverLimitsNear(body, porch, floor.walls)),
          ),
          bayGrounds: groundsNear(porch, grounds),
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
  store: { floorList: 'porches' },
  createNodeDeriver: createPorchNodeDeriver,
  planPrimitives: porchPlanPrimitives,
  ...porchHit,
  ...porchEdit,
  label: porchLabel,
  wallCover: ({ roof }) => roof?.wallCover,
}
