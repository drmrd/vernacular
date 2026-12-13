import { elementKey, type FurnitureInstance } from '../../core'
import type { ToolId } from '../tools/active-tool-context'

/** The selection key of a furniture piece: the element key of kind `furniture`. */
export function furnitureSelectionKey(id: string): string {
  return elementKey({ kind: 'furniture', id })
}

/**
 * The single editable furniture: the select tool must be active, exactly one id
 * must be selected, and that id must name a furniture instance present in
 * `furniture`. Returns that `FurnitureInstance`, or null when no single
 * furniture is editable. The selection holds a furniture piece under its
 * element key; this otherwise mirrors `singleSelectedOpening`.
 */
export function singleSelectedFurniture(
  tool: ToolId,
  selectedIds: ReadonlySet<string>,
  furniture: readonly FurnitureInstance[],
): FurnitureInstance | null {
  if (tool !== 'select' || selectedIds.size !== 1) {
    return null
  }
  const [onlyId] = selectedIds
  return furniture.find((item) => furnitureSelectionKey(item.id) === onlyId) ?? null
}
