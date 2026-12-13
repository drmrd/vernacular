import { elementKey, type SceneGraph } from '../../core'

/** The ids of the graph's element nodes the selection holds, by node id or by element key. */
export function selectedNodeIds(
  graph: Pick<SceneGraph, 'elements'>,
  selectedKeys: ReadonlySet<string>,
): ReadonlySet<string> {
  return new Set(
    Object.values(graph.elements)
      .flat()
      .filter((node) => selectedKeys.has(node.id) || selectedKeys.has(elementKey(node.element)))
      .map((node) => node.id),
  )
}
