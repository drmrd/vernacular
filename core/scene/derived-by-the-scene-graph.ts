import type { NodeDeriver } from '../elements/element-kind'
import type { ElementSceneNode } from '../elements/element-scene-node'

const NO_NODES: readonly never[] = []

/** For a kind whose nodes the scene graph deriver still makes by hand. Slice 10 deletes it. */
export function derivedByTheSceneGraph<Node extends ElementSceneNode>(): NodeDeriver<Node> {
  return () => NO_NODES
}
