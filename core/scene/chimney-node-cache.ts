import { NO_ROOF_OVER } from '../chimney/chimney-extent'
import { resolveGradeElevation } from '../model/site'
import type { Chimney, Project } from '../model/types'
import { deriveChimneyNodes, type ChimneySceneNode } from './chimney-scene-node'

interface CachedChimneyNodes {
  chimneys: Chimney[] | undefined
  floorsKey: string
  gradeElevation: number
  nodes: ChimneySceneNode[]
}

/** The floor values a node reads: each floor's id, elevation, and ceiling height. */
function floorsKeyOf(project: Project): string {
  return JSON.stringify(
    project.floors.map((floor) => [floor.id, floor.elevation, floor.defaultCeilingHeight]),
  )
}

/**
 * Derives the chimney nodes again only when the stack list, a floor's id, elevation, or ceiling
 * height, or grade changes; any other edit returns the same array.
 */
export function createChimneyNodeCache(): (project: Project) => ChimneySceneNode[] {
  let cached: CachedChimneyNodes | undefined
  return (project) => {
    const floorsKey = floorsKeyOf(project)
    const gradeElevation = resolveGradeElevation(project.site)
    if (
      cached !== undefined &&
      cached.chimneys === project.chimneys &&
      cached.floorsKey === floorsKey &&
      cached.gradeElevation === gradeElevation
    ) {
      return cached.nodes
    }
    const nodes = deriveChimneyNodes(project, NO_ROOF_OVER)
    cached = { chimneys: project.chimneys, floorsKey, gradeElevation, nodes }
    return nodes
  }
}
