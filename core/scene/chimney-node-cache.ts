import { roofHeightQueryFor } from '../chimney/roof-height-query'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Floor, Project } from '../model/types'
import { deriveChimneyNodes, type ChimneySceneNode } from './chimney-scene-node'

interface CachedChimneyNodes {
  chimneys: Chimney[] | undefined
  floorsKey: string
  roofLists: readonly Floor['roofs'][]
  gradeElevation: number
  nodes: ChimneySceneNode[]
}

/** The floor values a node reads: each floor's id, elevation, and ceiling height. */
function floorsKeyOf(project: Project): string {
  return JSON.stringify(
    project.floors.map((floor) => [floor.id, floor.elevation, floor.defaultCeilingHeight]),
  )
}

function sameRoofLists(
  cachedLists: readonly Floor['roofs'][],
  lists: readonly Floor['roofs'][],
): boolean {
  return cachedLists.length === lists.length && cachedLists.every((roofs, i) => roofs === lists[i])
}

/**
 * Derives the chimney nodes again only when the stack list, a floor's id, elevation, or ceiling
 * height, a floor's roofs, or grade changes; any other edit returns the same array.
 */
export function createChimneyNodeCache(): (project: Project) => ChimneySceneNode[] {
  let cached: CachedChimneyNodes | undefined
  return (project) => {
    const floorsKey = floorsKeyOf(project)
    const roofLists = project.floors.map((floor) => floor.roofs)
    const gradeElevation = resolveGradeElevation(project.site)
    if (
      cached !== undefined &&
      cached.chimneys === project.chimneys &&
      cached.floorsKey === floorsKey &&
      sameRoofLists(cached.roofLists, roofLists) &&
      cached.gradeElevation === gradeElevation
    ) {
      return cached.nodes
    }
    const nodes = deriveChimneyNodes(project, roofHeightQueryFor(project))
    cached = { chimneys: project.chimneys, floorsKey, roofLists, gradeElevation, nodes }
    return nodes
  }
}
