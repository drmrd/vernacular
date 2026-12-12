import type { SceneGraph } from './scene-graph'
import { scopeSceneGraph } from './scene-scope'

/** Narrow a scene graph to a single active floor (empty when no floor is active). */
export function sceneGraphForFloor(graph: SceneGraph, floorId: string | null): SceneGraph {
  return scopeSceneGraph(graph, (candidateFloorId) => candidateFloorId === floorId)
}
