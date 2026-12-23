import type { NodeDeriver } from '../elements/element-kind'
import { baySceneNodes, type BaySceneNode } from './bay-scene-node'
import { sameItems } from './same-items'

function keyOf(node: BaySceneNode): string {
  return `${node.floorId}/${node.id}`
}

/** The kept node when the new one says the same, so an edit that changes no bay keeps its node. */
function keptWhenEqual(kept: BaySceneNode | undefined, node: BaySceneNode): BaySceneNode {
  return kept !== undefined && JSON.stringify(kept) === JSON.stringify(node) ? kept : node
}

/** Derives the bay nodes of every floor, and gives back the node and the array of the last call when they are unchanged. */
export function createBayNodeCache(): NodeDeriver<BaySceneNode> {
  let kept = new Map<string, BaySceneNode>()
  let previous: readonly BaySceneNode[] = []
  return (project) => {
    const nodes = project.floors
      .flatMap(baySceneNodes)
      .map((node) => keptWhenEqual(kept.get(keyOf(node)), node))
    kept = new Map(nodes.map((node) => [keyOf(node), node]))
    previous = sameItems(previous, nodes) ? previous : nodes
    return previous
  }
}
