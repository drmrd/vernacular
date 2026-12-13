import type { ElementSceneNode } from './element-scene-node'

export interface LabelContext<Node extends ElementSceneNode = ElementSceneNode> {
  /** One node for each element of the kind, in graph order. `siblings[index]` is the labeled one. */
  readonly siblings: readonly Node[]
  /** Catalog names by content hash, when the caller has them. */
  readonly assetNames?: ReadonlyMap<string, string>
}

export type ElementLabel<Node extends ElementSceneNode = ElementSceneNode> = (
  node: Node,
  index: number,
  context: LabelContext<Node>,
) => string

/** "Wall 1" for `('Wall', 0)`. */
export function numberedLabel(noun: string, index: number): string {
  return `${noun} ${index + 1}`
}

/** How many of `siblings[0..index]` share the key of `siblings[index]`: the number within a type. */
export function ordinalWithinKey<Node>(
  siblings: readonly Node[],
  index: number,
  keyOf: (node: Node) => string | undefined,
): number {
  const key = keyOf(siblings[index] as Node)
  return siblings.slice(0, index + 1).filter((sibling) => keyOf(sibling) === key).length
}
