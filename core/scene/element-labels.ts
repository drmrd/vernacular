import type { ElementKindRegistry } from '../elements/element-kind'
import type { ElementSceneNode } from '../elements/element-scene-node'
import { elementKey } from '../elements/element-ref'
import { nodesOf } from './nodes-of'
import type { SceneGraph } from './scene-graph'

export interface ElementLabelOptions {
  readonly assetNames?: ReadonlyMap<string, string>
}

/** The first node of each element, so a stack with a node on two floors counts once. */
export function onePerElement(nodes: readonly ElementSceneNode[]): readonly ElementSceneNode[] {
  const firstNodeByKey = new Map<string, ElementSceneNode>()
  for (const node of nodes) {
    const key = elementKey(node.element)
    if (!firstNodeByKey.has(key)) firstNodeByKey.set(key, node)
  }
  return [...firstNodeByKey.values()]
}

/**
 * One node for each element of the kind. A node of another kind's element, such as a facet of a bay
 * in the list of walls, is a part of that element and is left out.
 */
export function ownElementNodes(
  nodes: readonly ElementSceneNode[],
  kindId: string,
): readonly ElementSceneNode[] {
  return onePerElement(nodes.filter((node) => node.element.kind === kindId))
}

/** The label of every element in the graph, by element key. */
export function elementLabels(
  graph: Pick<SceneGraph, 'elements'>,
  kinds: ElementKindRegistry,
  options: ElementLabelOptions = {},
): ReadonlyMap<string, string> {
  const labels = new Map<string, string>()
  for (const kind of kinds.kinds) {
    const siblings = ownElementNodes(nodesOf(graph, kind), kind.id)
    const context = { siblings, ...options }
    siblings.forEach((node, index) => {
      labels.set(elementKey(node.element), kind.label(node, index, context))
    })
  }
  return labels
}
