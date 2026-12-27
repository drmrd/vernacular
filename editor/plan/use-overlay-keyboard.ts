import { useCallback, type FocusEvent, type KeyboardEvent, type RefObject } from 'react'
import { pickByKey, useRovingEntries, type SelectionStore } from '../../bridge'
import {
  useArmedToolKeepsSelection,
  useArmedToolTakesPlanKeys,
} from '../tools/use-armed-tool-keeps-selection'

export interface OverlayKeyboard {
  /** The roving-tabindex focus index; the matching proxy carries tabIndex 0, the rest -1. */
  focusIndex: number
  /** Ref for the overlay container, used to move DOM focus between proxies. */
  containerRef: RefObject<HTMLDivElement | null>
  /**
   * Container keydown: arrow/Home/End move the roving focus; Escape clears the selection,
   * unless the armed tool works on it. An armed tool that takes the keys of the plan gets the others.
   */
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
  /**
   * Replace the selection with one entity, or toggle it into the selection when additive. Absent
   * while the armed tool takes the keys of the plan.
   */
  onSelect: ((id: string, additive: boolean) => void) | undefined
  /** Container focus: the roving focus follows a proxy that was focused in another way. */
  onFocus: (event: FocusEvent<HTMLElement>) => void
  focusProxy: (index: number) => void
}

/**
 * Roving-tabindex focus management for the plan overlay proxies. Moves DOM focus on
 * arrow/Home/End via useRovingEntries, and clears the selection on Escape, unless the
 * armed tool works on it. Composed alongside (not replacing) use-selection-keyboard,
 * which still owns the select-tool editing keystrokes on the window; Enter and Space
 * selection is handled by the focused EntityProxy itself.
 */
export function useOverlayKeyboard(
  ids: readonly string[],
  selection: SelectionStore,
): OverlayKeyboard {
  const { moveFocus, focusEntry, ...roving } = useRovingEntries(ids, 'stop')
  const armedToolKeepsSelection = useArmedToolKeepsSelection()
  const armedToolTakesKeys = useArmedToolTakesPlanKeys()

  function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!armedToolKeepsSelection) selection.clear()
      return
    }
    if (armedToolTakesKeys) return
    // An arrow key belongs to a list with entries, also where the focus cannot move further.
    const claimsArrow = ids.length > 0 && event.key.startsWith('Arrow')
    if (moveFocus(event.key) || claimsArrow) event.preventDefault()
  }

  const onSelect = useCallback(
    (id: string, additive: boolean) => {
      pickByKey(selection, id, additive)
    },
    [selection],
  )

  return {
    ...roving,
    focusProxy: focusEntry,
    onKeyDown,
    onSelect: armedToolTakesKeys ? undefined : onSelect,
  }
}
