import { standsOutsideOverBasements, type HouseOutlines } from '../chimney/chimney-extent'
import { roofHeightQueryFor } from '../chimney/roof-height-query'
import type { NodeDeriver } from '../elements/element-kind'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Floor, Project } from '../model/types'
import type { FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { deriveChimneyNodes, type ChimneySceneNode } from './chimney-scene-node'
import { sameItems } from './same-items'

interface CachedChimneyNodes {
  chimneys: Chimney[] | undefined
  floorsKey: string
  roofLists: readonly Floor['roofs'][]
  porchLists: readonly Floor['porches'][]
  gradeElevation: number
  outsideKey: string
  nodes: readonly ChimneySceneNode[]
}

/** The floor values a node reads: each floor's id, elevation, and ceiling height. */
function floorsKeyOf(project: Project): string {
  return JSON.stringify(
    project.floors.map((floor) => [floor.id, floor.elevation, floor.defaultCeilingHeight]),
  )
}

/**
 * The rooms with a roof over them, by floor id. Undefined when the plan geometry of a floor is not
 * known, and when no stack stands in the project or no floor lies under another, where no stack
 * reads them.
 */
function houseOutlinesOf(
  project: Project,
  planGeometry: readonly FloorPlanGeometry[],
): HouseOutlines | undefined {
  if ((project.chimneys ?? []).length === 0 || project.floors.length === 1) return undefined
  const outlines = new Map(
    planGeometry.map(({ floorId, rooms }) => [
      floorId,
      rooms
        .filter((room) => room.openToSky !== true)
        .map((room) => ({ outline: room.outerPolygon, holes: room.holes ?? [] })),
    ]),
  )
  return project.floors.every((floor) => outlines.has(floor.id)) ? outlines : undefined
}

/** The ids of the stacks that go to the ground because they stand outside over basements. */
function outsideKeyOf(project: Project, houseOutlines: HouseOutlines | undefined): string {
  const { floors, chimneys = [], site } = project
  const context = { floors, gradeElevation: resolveGradeElevation(site), houseOutlines }
  return JSON.stringify(
    floors.flatMap((floor) =>
      chimneys
        .filter((chimney) => chimney.baseFloorId === floor.id)
        .filter((chimney) => standsOutsideOverBasements(chimney, floor, context))
        .map((chimney) => chimney.id),
    ),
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
 * The new nodes, with the cached nodes in place of each stack that says the same. The cached array
 * stays when that holds for all, so an edit that moves no stack keeps it.
 */
function keptWhenEqual(
  cached: CachedChimneyNodes | undefined,
  nodes: readonly ChimneySceneNode[],
): readonly ChimneySceneNode[] {
  if (cached === undefined) return nodes
  const before = nodesByStack(cached.nodes)
  const reused = new Map<ChimneySceneNode, ChimneySceneNode>()
  for (const [chimneyId, stack] of nodesByStack(nodes)) {
    const stackBefore = before.get(chimneyId) ?? []
    if (JSON.stringify(stackBefore) !== JSON.stringify(stack)) continue
    stack.forEach((node, index) => reused.set(node, stackBefore[index] ?? node))
  }
  const kept = nodes.map((node) => reused.get(node) ?? node)
  return sameItems(cached.nodes, kept) ? cached.nodes : kept
}

/**
 * Derives the chimney nodes again only when the stack list, a floor's id, elevation, or ceiling
 * height, a floor's roofs or porches, or grade changes, or when an edit of the rooms puts a stack
 * outside the house or inside it. Any other edit returns the same array, and so does an edit of
 * these that leaves every node as it was, such as a new railing on a porch. A porch counts because
 * its roof can stand under a stack.
 */
export function createChimneyNodeCache(): NodeDeriver<ChimneySceneNode> {
  let cached: CachedChimneyNodes | undefined
  return (project, { planGeometry }) => {
    const floorsKey = floorsKeyOf(project)
    const roofLists = project.floors.map((floor) => floor.roofs)
    const porchLists = project.floors.map((floor) => floor.porches)
    const gradeElevation = resolveGradeElevation(project.site)
    const houseOutlines = houseOutlinesOf(project, planGeometry)
    const outsideKey = outsideKeyOf(project, houseOutlines)
    if (
      cached !== undefined &&
      cached.chimneys === project.chimneys &&
      cached.floorsKey === floorsKey &&
      sameItems(cached.roofLists, roofLists) &&
      sameItems(cached.porchLists, porchLists) &&
      cached.gradeElevation === gradeElevation &&
      cached.outsideKey === outsideKey
    ) {
      return cached.nodes
    }
    const derived = deriveChimneyNodes(project, roofHeightQueryFor(project), houseOutlines)
    const nodes = keptWhenEqual(cached, derived)
    cached = {
      chimneys: project.chimneys,
      floorsKey,
      roofLists,
      porchLists,
      gradeElevation,
      outsideKey,
      nodes,
    }
    return nodes
  }
}
