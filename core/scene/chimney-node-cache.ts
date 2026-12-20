import { roofHeightQueryFor } from '../chimney/roof-height-query'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Floor, Project } from '../model/types'
import { deriveChimneyNodes, type ChimneySceneNode } from './chimney-scene-node'
import { sameItems } from './same-items'

interface CachedChimneyNodes {
  chimneys: Chimney[] | undefined
  floorsKey: string
  roofLists: readonly Floor['roofs'][]
  porchLists: readonly Floor['porches'][]
  gradeElevation: number
  nodes: ChimneySceneNode[]
}

/** The floor values a node reads: each floor's id, elevation, and ceiling height. */
function floorsKeyOf(project: Project): string {
  return JSON.stringify(
    project.floors.map((floor) => [floor.id, floor.elevation, floor.defaultCeilingHeight]),
  )
}

/** The cached nodes when the new ones say the same, so an edit that moves no stack keeps the array. */
function keptWhenEqual(cached: ChimneySceneNode[] | undefined, nodes: ChimneySceneNode[]) {
  return cached !== undefined && JSON.stringify(cached) === JSON.stringify(nodes) ? cached : nodes
}

/**
 * Derives the chimney nodes again only when the stack list, a floor's id, elevation, or ceiling
 * height, a floor's roofs or porches, or grade changes. Any other edit returns the same array, and
 * so does an edit of these that leaves every node as it was, such as a new railing on a porch. A
 * porch counts because its roof can stand under a stack.
 */
export function createChimneyNodeCache(): (project: Project) => ChimneySceneNode[] {
  let cached: CachedChimneyNodes | undefined
  return (project) => {
    const floorsKey = floorsKeyOf(project)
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
    const nodes = keptWhenEqual(
      cached?.nodes,
      deriveChimneyNodes(project, roofHeightQueryFor(project)),
    )
    cached = { chimneys: project.chimneys, floorsKey, roofLists, porchLists, gradeElevation, nodes }
    return nodes
  }
}
