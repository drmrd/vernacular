import { numberedLabel, ordinalWithinKey, type ElementLabel } from '../elements/element-label'
import type { FurnitureSceneNode } from './scene-graph'

export const furnitureLabel: ElementLabel<FurnitureSceneNode> = (node, index, context) => {
  if (node.name !== undefined) return node.name
  const catalogNameOf = (piece: FurnitureSceneNode): string | undefined =>
    piece.name === undefined ? context.assetNames?.get(piece.assetRef.contentHash) : undefined
  const catalogName = catalogNameOf(node)
  if (catalogName === undefined) return numberedLabel('Furniture', index)
  return `${catalogName} ${ordinalWithinKey(context.siblings, index, catalogNameOf)}`
}
