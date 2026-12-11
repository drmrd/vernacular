import { FLOOR_NODE_PREFIX, type SceneGraph } from './scene-graph'
import { sceneGraphOf } from './scene-graph-of'

/**
 * A scene graph scoped for the 3D view. framedFloorId is the model id of the floor the camera
 * frames; absent or null frames every floor drawn.
 */
export interface ScopedSceneGraph extends SceneGraph {
  framedFloorId?: string | null
}

/**
 * Narrows a scene graph to the floors `keepsFloor` accepts: their floor nodes, the nodes of every
 * element kind on them, and their plan geometry. A kind left with no node has no `elements` key,
 * and a scope that keeps no plan geometry has no `planGeometry`.
 */
export function scopeSceneGraph(
  graph: SceneGraph,
  keepsFloor: (floorId: string) => boolean,
): SceneGraph {
  const onKeptFloor = (node: { floorId: string }): boolean => keepsFloor(node.floorId)
  const planGeometry = graph.planGeometry?.filter(onKeptFloor) ?? []
  return sceneGraphOf({
    nodes: graph.nodes.filter((node) => keepsFloor(node.id.slice(FLOOR_NODE_PREFIX.length))),
    walls: graph.walls.filter(onKeptFloor),
    rooms: graph.rooms.filter(onKeptFloor),
    underlays: graph.underlays.filter(onKeptFloor),
    openings: graph.openings.filter(onKeptFloor),
    dimensions: graph.dimensions.filter(onKeptFloor),
    stairs: graph.stairs.filter(onKeptFloor),
    furniture: graph.furniture.filter(onKeptFloor),
    elements: Object.fromEntries(
      Object.entries(graph.elements).map(([kindId, nodes]) => [kindId, nodes.filter(onKeptFloor)]),
    ),
    ...(graph.gradeElevation === undefined ? {} : { gradeElevation: graph.gradeElevation }),
    ...(planGeometry.length === 0 ? {} : { planGeometry }),
  })
}
