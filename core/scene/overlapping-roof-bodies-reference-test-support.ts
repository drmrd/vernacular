import { floorAboveOf } from '../model/floor-above'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import { resolveGradeElevation } from '../model/site'
import { standsOverStory } from '../model/story-below'
import type { Project } from '../model/types'
import { placedBodiesOfProject } from './overlapping-roof-bodies'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'
import { roofSceneNode, withFloorAbove, type RoofSceneNode } from './roof-scene-node'

/**
 * The nodes of every roof and porch of a project, each derived against every other body. A porch
 * with several roof bodies is joined once for each of them.
 */
export interface NodesAmongAllBodies {
  roofs: ReadonlyMap<string, RoofSceneNode>
  porches: ReadonlyMap<string, PorchSceneNode>
}

export function nodesAmongAllBodies(project: Project): NodesAmongAllBodies {
  const among = placedBodiesOfProject(project)
  const gradeElevation = resolveGradeElevation(project.site)
  const roofs = new Map<string, RoofSceneNode>()
  const porches = new Map<string, PorchSceneNode>()
  const joinedTo = (source: Roof | Porch) =>
    among.bodies
      .filter((body) => body.source === source)
      .map((placed) => ({ placed, others: among.bodies.filter((body) => body !== placed) }))
  for (const floor of project.floors) {
    const floorAboveId = floorAboveOf(project.floors, floor)
    for (const roof of floor.roofs ?? []) {
      const [joined] = joinedTo(roof)
      const node = roofSceneNode(roof, floor, joined)
      roofs.set(roof.id, withFloorAbove(node, floorAboveId))
    }
    for (const porch of floor.porches ?? []) {
      const joined = joinedTo(porch)
      const context = {
        floor,
        gradeElevation,
        overStory: standsOverStory(project.floors, floor, gradeElevation),
        ...(floorAboveId === undefined ? {} : { floorAboveId }),
        ...(joined.length === 0 ? {} : { joined }),
      }
      porches.set(porch.id, porchSceneNode(porch, context))
    }
  }
  return { roofs, porches }
}
