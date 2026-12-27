import type { KeyboardEvent } from 'react'

import { useRovingEntries, type RovingEntries } from './use-roving-entries'

export interface ProxyRovingFocus extends Pick<
  RovingEntries,
  'focusIndex' | 'containerRef' | 'onFocus'
> {
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

/** Roving-tabindex focus for the 3D proxy options, which goes around at the ends of the list. */
export function useProxyRovingFocus(ids: readonly string[]): ProxyRovingFocus {
  const { focusIndex, containerRef, onFocus, moveFocus } = useRovingEntries(ids, 'wrap')

  function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
    // An arrow key belongs to a list with entries, also where the focus cannot move further.
    const claimsArrow = ids.length > 0 && event.key.startsWith('Arrow')
    if (moveFocus(event.key) || claimsArrow) event.preventDefault()
  }

  return { focusIndex, containerRef, onFocus, onKeyDown }
}
