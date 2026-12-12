import type { ElementKind } from '../elements/element-kind'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SceneGraph } from './scene-graph'

const NO_NODES: readonly ElementSceneNode[] = Object.freeze([])

/** The nodes of one element kind, or one shared empty array when the graph holds none. */
export function nodesOf<Node extends ElementSceneNode>(
  graph: Pick<SceneGraph, 'elements'>,
  kind: ElementKind<Node>,
): readonly Node[] {
  return (graph.elements[kind.id] ?? NO_NODES) as readonly Node[]
}
