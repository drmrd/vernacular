import type { SelectionStore } from '../../bridge'
import { OPENING_KIND_ID, STAIR_KIND_ID, type ElementRef } from '../../core'

/**
 * Selection is bridge-owned and outside undo history (ADR-0020); selecting a
 * just-placed entity here, rather than through the command, shows it in the
 * inspector without adding an undo step or disarming the placement tool.
 *
 * The element reference is what a click on the plan selects and what the
 * inspector, the plan highlight, and Delete look up.
 */
export function selectPlacedEntity(selection: SelectionStore, element: ElementRef): void {
  selection.select(element)
}

/** Select a just-placed opening by its element reference. */
export function selectPlacedOpening(selection: SelectionStore, openingId: string): void {
  selectPlacedEntity(selection, { kind: OPENING_KIND_ID, id: openingId })
}

/** Select a just-placed stair by its element reference. */
export function selectPlacedStair(selection: SelectionStore, stairId: string): void {
  selectPlacedEntity(selection, { kind: STAIR_KIND_ID, id: stairId })
}
