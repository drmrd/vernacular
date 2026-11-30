import { pathEnd, pathStart } from '../geometry/wall-path'
import type { Wall } from '../model/types'
import { buildWallGraph } from '../topology/wall-graph'
import type { WallSceneNode } from './scene-graph'

/** The nodes in the shape of model walls, under their node ids. */
function withWallEnds(nodes: readonly WallSceneNode[]): (WallSceneNode & Wall)[] {
  return nodes.map((node) => ({ ...node, start: pathStart(node.path), end: pathEnd(node.path) }))
}

/** The wall graph of the nodes, keyed by their node ids. */
export function wallGraphOfNodes(
  nodes: readonly WallSceneNode[],
): ReturnType<typeof buildWallGraph> {
  return buildWallGraph(withWallEnds(nodes))
}
