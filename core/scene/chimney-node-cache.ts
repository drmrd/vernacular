import { roofHeightQueryFor } from '../chimney/roof-height-query'
import type { DerivationContext, NodeDeriver } from '../elements/element-kind'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Floor, Project } from '../model/types'
import { deriveChimneyNodes, type ChimneySceneNode } from './chimney-scene-node'
import { sameItems } from './same-items'

interface CachedChimneyNodes {
  chimneys: Chimney[] | undefined
  revisions: ReadonlyMap<string, number>
  floorsKey: string
  roofLists: readonly Floor['roofs'][]
  porchLists: readonly Floor['porches'][]
  gradeElevation: number
  nodes: readonly ChimneySceneNode[]
}

function revisionsOf(
  project: Project,
  { floorRevision }: DerivationContext,
): ReadonlyMap<string, number> {
  return new Map(project.floors.map(({ id }) => [id, floorRevision?.(id) ?? 0]))
}

/** The floor values a node reads: each floor's id, elevation, and ceiling height. */
function floorsKeyOf(project: Project, revisions: ReadonlyMap<string, number>): string {
  return JSON.stringify(
    project.floors.map((floor) => [
      floor.id,
      revisions.get(floor.id),
      floor.elevation,
      floor.defaultCeilingHeight,
    ]),
  )
}

/** The nodes of each stack, under the chimney id. */
function nodesByStack(
  nodes: readonly ChimneySceneNode[],
): ReadonlyMap<string, readonly ChimneySceneNode[]> {
  const stacks = new Map<string, ChimneySceneNode[]>()
  for (const node of nodes) {
    const stack = stacks.get(node.chimneyId)
    if (stack === undefined) stacks.set(node.chimneyId, [node])
    else stack.push(node)
  }
  return stacks
}

/**
 * The new nodes, with the cached node in place of each one whose stack says the same and whose floor
 * has the same revision. The cached array stays when that holds for all, so an edit that moves no
 * stack keeps it.
 */
function keptWhenEqual(
  cached: CachedChimneyNodes | undefined,
  nodes: readonly ChimneySceneNode[],
  revisions: ReadonlyMap<string, number>,
): readonly ChimneySceneNode[] {
  if (cached === undefined) return nodes
  const before = nodesByStack(cached.nodes)
  const reused = new Map<ChimneySceneNode, ChimneySceneNode>()
  for (const [chimneyId, stack] of nodesByStack(nodes)) {
    const stackBefore = before.get(chimneyId) ?? []
    if (JSON.stringify(stackBefore) !== JSON.stringify(stack)) continue
    stack.forEach((node, index) => {
      const sameFloor = cached.revisions.get(node.floorId) === revisions.get(node.floorId)
      if (sameFloor) reused.set(node, stackBefore[index] ?? node)
    })
  }
  const kept = nodes.map((node) => reused.get(node) ?? node)
  return sameItems(cached.nodes, kept) ? cached.nodes : kept
}

/**
 * Derives the chimney nodes again only when the stack list, a floor's id, revision, elevation, or
 * ceiling height, a floor's roofs or porches, or grade changes. Any other edit returns the same
 * array, and so does an edit of these that leaves every node as it was, such as a new railing on a
 * porch. A porch counts because its roof can stand under a stack.
 */
export function createChimneyNodeCache(): NodeDeriver<ChimneySceneNode> {
  let cached: CachedChimneyNodes | undefined
  return (project, context) => {
    const revisions = revisionsOf(project, context)
    const floorsKey = floorsKeyOf(project, revisions)
    const roofLists = project.floors.map((floor) => floor.roofs)
    const porchLists = project.floors.map((floor) => floor.porches)
    const gradeElevation = resolveGradeElevation(project.site)
    if (
      cached !== undefined &&
      cached.chimneys === project.chimneys &&
      cached.floorsKey === floorsKey &&
      sameItems(cached.roofLists, roofLists) &&
      sameItems(cached.porchLists, porchLists) &&
      cached.gradeElevation === gradeElevation
    ) {
      return cached.nodes
    }
    const derived = deriveChimneyNodes(project, roofHeightQueryFor(project))
    const nodes = keptWhenEqual(cached, derived, revisions)
    cached = {
      chimneys: project.chimneys,
      revisions,
      floorsKey,
      roofLists,
      porchLists,
      gradeElevation,
      nodes,
    }
    return nodes
  }
}
