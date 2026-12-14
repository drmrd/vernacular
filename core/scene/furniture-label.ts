import { numberedLabel, ordinalWithinKey, type ElementLabel } from '../elements/element-label'
import type { FurnitureSceneNode } from './scene-graph'

const hasOwnName = (piece: FurnitureSceneNode): piece is FurnitureSceneNode & { name: string } =>
  piece.name !== undefined && piece.name.trim() !== ''

export const furnitureLabel: ElementLabel<FurnitureSceneNode> = (node, index, context) => {
  if (hasOwnName(node)) return node.name
  const catalogNameOf = (piece: FurnitureSceneNode): string | undefined =>
    hasOwnName(piece) ? undefined : context.assetNames?.get(piece.assetRef.contentHash)
  const catalogName = catalogNameOf(node)
  if (catalogName === undefined) return numberedLabel('Furniture', index)
  return `${catalogName} ${ordinalWithinKey(context.siblings, index, catalogNameOf)}`
}
