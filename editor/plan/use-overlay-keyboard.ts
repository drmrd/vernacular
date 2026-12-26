import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type RefObject,
} from 'react'
import { pickByKey, type SelectionStore } from '../../bridge'
import {
  useArmedToolKeepsSelection,
  useArmedToolTakesPlanKeys,
} from '../tools/use-armed-tool-keeps-selection'
import { nextFocusIndex } from './overlay-keyboard'

const OPTION_SELECTOR = '[role="option"]'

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

/** The focused proxy, by its place among the proxies of the container, and how to move the focus. */
function useProxyFocus(count: number) {
  const [focusIndex, setFocusIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement | null>(null)

  // Keep the roving index in range as proxies appear and disappear.
  useEffect(() => {
    setFocusIndex((current) => Math.min(current, Math.max(0, count - 1)))
  }, [count])

  const focusProxy = useCallback((index: number) => {
    containerRef.current?.querySelectorAll<HTMLElement>(OPTION_SELECTOR).item(index)?.focus()
  }, [])

  const onFocus = useCallback((event: FocusEvent<HTMLElement>) => {
    const proxies = [...event.currentTarget.querySelectorAll(OPTION_SELECTOR)]
    const index = proxies.indexOf(event.target)
    if (index >= 0) setFocusIndex(index)
  }, [])

  const moveFocus = useCallback(
    (key: string): boolean => {
      const next = nextFocusIndex(focusIndex, key, count)
      if (next === focusIndex) return false
      setFocusIndex(next)
      focusProxy(next)
      return true
    },
    [focusIndex, count, focusProxy],
  )

  return { focusIndex, containerRef, focusProxy, onFocus, moveFocus }
}

/**
 * Roving-tabindex focus management for the plan overlay proxies. Holds the focused
 * index, moves DOM focus on arrow/Home/End via nextFocusIndex, and clears the
 * selection on Escape, unless the armed tool works on it. Composed alongside (not
 * replacing) use-selection-keyboard, which still owns the select-tool editing
 * keystrokes on the window; Enter and Space selection is handled by the focused
 * EntityProxy itself.
 */
export function useOverlayKeyboard(count: number, selection: SelectionStore): OverlayKeyboard {
  const { moveFocus, ...proxyFocus } = useProxyFocus(count)
  const armedToolKeepsSelection = useArmedToolKeepsSelection()
  const armedToolTakesKeys = useArmedToolTakesPlanKeys()

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!armedToolKeepsSelection) selection.clear()
        return
      }
      if (armedToolTakesKeys) return
      // An arrow key belongs to a list with entries, also where the focus cannot move further.
      const claimsArrow = count > 0 && event.key.startsWith('Arrow')
      if (moveFocus(event.key) || claimsArrow) event.preventDefault()
    },
    [count, selection, armedToolKeepsSelection, armedToolTakesKeys, moveFocus],
  )

  const onSelect = useCallback(
    (id: string, additive: boolean) => {
      pickByKey(selection, id, additive)
    },
    [selection],
  )

  return { ...proxyFocus, onKeyDown, onSelect: armedToolTakesKeys ? undefined : onSelect }
}
