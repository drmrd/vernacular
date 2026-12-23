import type { Bay } from '../model/bay'
import type { Project } from '../model/types'
import { houseFloor, houseProject } from '../bay/bay-house-test-support'
import type { BaySceneNode } from './bay-scene-node'
import { BAY_KIND_ID } from './bay-kind'
import { deriveSceneGraph } from './scene-graph'

/** The nodes of the bays that the scene graph of a project holds, in graph order. */
export function bayNodesOf(project: Project): readonly BaySceneNode[] {
  return (deriveSceneGraph(project).elements[BAY_KIND_ID] ?? []) as readonly BaySceneNode[]
}

/** The nodes of the bays of the story of the sample house with these bays. */
export function bayNodesOfHouse(...bays: readonly Bay[]): readonly BaySceneNode[] {
  return bayNodesOf(houseProject(houseFloor(bays)))
}
