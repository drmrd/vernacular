import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import type { Porch } from '../model/porch'
import { resolveGradeElevation } from '../model/site'
import type { Project } from '../model/types'
import { acceptedPorch } from '../porch/porch-rules'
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
  node: PorchSceneNode
}

/**
 * Whether `cached` was built from what the node reads: the same porch object, and the floor's id,
 * elevation, and ceiling height, and grade, by value.
 */
function isCurrent(cached: CachedPorchNode, porch: Porch, context: PorchNodeContext): boolean {
  const { floor, gradeElevation } = context
  return (
    cached.porch === porch &&
    cached.floorId === floor.id &&
    cached.floorElevation === floor.elevation &&
    cached.defaultCeilingHeight === floor.defaultCeilingHeight &&
    cached.gradeElevation === gradeElevation
  )
}

/** The porch's cache entry, reusing `cached` while the porch and its context are unchanged. */
function memoizedPorchNode(
  cached: CachedPorchNode | undefined,
  porch: Porch,
  context: PorchNodeContext,
): CachedPorchNode | undefined {
  if (cached !== undefined && isCurrent(cached, porch, context)) return cached
  const accepted = acceptedPorch(porch)
  if (accepted === undefined) return undefined
  const { floor, gradeElevation } = context
  return {
    porch,
    floorId: floor.id,
    floorElevation: floor.elevation,
    defaultCeilingHeight: floor.defaultCeilingHeight,
    gradeElevation,
    node: porchSceneNodeOf(porch, accepted, context),
  }
}

function createPorchNodeDeriver(): NodeDeriver<PorchSceneNode> {
  let cache = new Map<string, CachedPorchNode>()
  let previous: readonly PorchSceneNode[] = []
  return (project: Project) => {
    const gradeElevation = resolveGradeElevation(project.site)
    const seen = new Map<string, CachedPorchNode>()
    const nodes = project.floors.flatMap((floor) =>
      (floor.porches ?? []).flatMap((porch) => {
        const entry = memoizedPorchNode(cache.get(porch.id), porch, { floor, gradeElevation })
        if (entry === undefined) return []
        seen.set(porch.id, entry)
        return [entry.node]
      }),
    )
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
