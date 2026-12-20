import { floorAboveOf } from '../model/floor-above'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import { resolveGradeElevation } from '../model/site'
import type { Project } from '../model/types'
import { placedBodiesOfProject } from './overlapping-roof-bodies'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'
import { roofSceneNode, withFloorAbove, type RoofSceneNode } from './roof-scene-node'

/** The nodes of every roof and porch of a project, each derived against every other body. */
export interface NodesAmongAllBodies {
  roofs: ReadonlyMap<string, RoofSceneNode>
  porches: ReadonlyMap<string, PorchSceneNode>
}

export function nodesAmongAllBodies(project: Project): NodesAmongAllBodies {
  const among = placedBodiesOfProject(project)
  const gradeElevation = resolveGradeElevation(project.site)
  const roofs = new Map<string, RoofSceneNode>()
  const porches = new Map<string, PorchSceneNode>()
  const joinedTo = (source: Roof | Porch) => {
    const placed = among.bodies.find((body) => body.source === source)
    return placed === undefined
      ? undefined
      : { placed, others: among.bodies.filter((body) => body !== placed) }
  }
  for (const floor of project.floors) {
    const floorAboveId = floorAboveOf(project.floors, floor)
    for (const roof of floor.roofs ?? []) {
      const node = roofSceneNode(roof, floor, joinedTo(roof))
      roofs.set(roof.id, withFloorAbove(node, floorAboveId))
    }
    for (const porch of floor.porches ?? []) {
      const joined = joinedTo(porch)
      const context = {
        floor,
        gradeElevation,
        ...(floorAboveId === undefined ? {} : { floorAboveId }),
        ...(joined === undefined ? {} : { joined }),
      }
      porches.set(porch.id, porchSceneNode(porch, context))
    }
  }
  return { roofs, porches }
}
