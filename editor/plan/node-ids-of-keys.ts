import { elementKey, type SceneGraph } from '../../core'

/** The ids of the graph's element nodes whose element key is among `keys`. */
export function nodeIdsOfKeys(
  graph: Pick<SceneGraph, 'elements'>,
  keys: Iterable<string>,
): ReadonlySet<string> {
  const wanted = new Set(keys)
  return new Set(
    Object.values(graph.elements)
      .flat()
      .filter((node) => wanted.has(elementKey(node.element)))
      .map((node) => node.id),
  )
}
