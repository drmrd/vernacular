import { useLayoutEffect, useRef, type FocusEvent } from 'react'

interface KeptFocusHandlers<E extends HTMLElement> {
  readonly onFocus: (event: FocusEvent<E>) => void
  readonly onBlur: (event: FocusEvent<E>) => void
}

/**
 * Spread the handlers on a container. When a commit removes the focused element inside it and the
 * focus is on the page body, `place` is called in that commit with the removed element.
 */
export function useKeptFocus<E extends HTMLElement>(
  place: (lost: HTMLElement) => void,
): KeptFocusHandlers<E> {
  const focused = useRef<HTMLElement | null>(null)
  // React sends no blur for an element that a commit removes, so each commit is checked.
  useLayoutEffect(() => {
    const lost = focused.current
    if (lost === null || lost.isConnected) {
      return
    }
    focused.current = null
    if (document.activeElement === document.body) {
      place(lost)
    }
  })
  return {
    onFocus: (event) => {
      focused.current = event.target
    },
    onBlur: () => {
      focused.current = null
    },
  }
}
