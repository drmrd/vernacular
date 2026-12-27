import {
  builtinElementTypes,
  getEntry,
  openingStoneOutline,
  type OpeningSceneNode,
  type OpeningStoneState,
} from '../../core'
import type { DrawableOpening } from './draw-opening'

// The plan symbol a node falls back to when its element type is missing from the
// registry; a cased opening draws only the gap and jamb caps, the safe default.
const FALLBACK_SYMBOL = 'cased-opening'

/**
 * Pair each opening scene node with the render decisions resolved from its
 * element type and the current selection. The symbol, the double flag, and the
 * head shape come from the `builtinElementTypes` entry (with a cased-opening /
 * single-leaf fallback when the type is unknown), and `selected` reflects the
 * selection set. An opening with a stone sill in `stones` also gets the outline of the sill.
 * Feeds `drawPlan`.
 */
export function toDrawableOpenings(
  openings: readonly OpeningSceneNode[],
  selectedIds: ReadonlySet<string>,
  stones?: ReadonlyMap<string, OpeningStoneState>,
): DrawableOpening[] {
  return openings.map((node) => {
    const type = getEntry(builtinElementTypes, node.type)
    const sill = stones?.get(node.id)?.stones.find((stone) => stone.part === 'sill')
    return {
      node,
      symbol: type?.plan2D.symbol ?? FALLBACK_SYMBOL,
      double: type?.opening?.double ?? false,
      selected: selectedIds.has(node.id),
      head: type?.scene3D.voidContour,
      ...(sill === undefined ? {} : { sill: openingStoneOutline(node, sill) }),
    }
  })
}
