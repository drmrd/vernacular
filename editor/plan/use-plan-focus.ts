import { useLayoutEffect, useRef, useState, type FocusEvent, type RefObject } from 'react'
import { successorOf, useKeptFocus } from '../../bridge'
import { elementKey } from '../../core'
import type { HandleTarget } from './handle-move'
import type { OverlayKeyboard } from './use-overlay-keyboard'

export interface PlanFocus {
  /** Spread it on the root of the overlay, which can take the focus. */
  root: {
    ref: RefObject<HTMLDivElement | null>
    onFocus: (event: FocusEvent<HTMLDivElement>) => void
    onBlur: (event: FocusEvent<HTMLDivElement>) => void
  }
  /** True while an entry of the plan list has the focus. */
  focused: boolean
  setFocused: (focused: boolean) => void
}

/** What was on the plan when React last committed it. */
interface CommittedPlan {
  readonly ids: readonly string[]
  /** The entry with the tab stop, which an entry with the focus always has. */
  readonly tabStop: string | undefined
  /** The element of the handles. */
  readonly handled: string | undefined
}

/** The entry that takes the focus from the element: its own while it stands, else a neighbor. */
function heirOf(
  lost: string | undefined,
  before: readonly string[],
  after: readonly string[],
): string | undefined {
  if (lost === undefined || after.includes(lost)) return lost
  return successorOf(lost, before, after)
}

/**
 * Keeps the focus on the plan when the focused entry or handle goes. It moves to the entry of the
 * same element or of a neighbor, and to the plan itself when none of the old entries is left. The
 * ids are the element keys of the entries, in their order.
 */
export function usePlanFocus(
  ids: readonly string[],
  keyboard: Pick<OverlayKeyboard, 'focusIndex' | 'focusProxy'>,
  handleTarget: HandleTarget | undefined,
): PlanFocus {
  const ref = useRef<HTMLDivElement>(null)
  const committed = useRef<CommittedPlan>({ ids: [], tabStop: undefined, handled: undefined })
  const [focused, setFocused] = useState(false)

  const keptFocus = useKeptFocus<HTMLDivElement>((lost) => {
    const before = committed.current
    const lostId = lost.getAttribute('role') === 'option' ? before.tabStop : before.handled
    const heir = heirOf(lostId, before.ids, ids)
    const index = ids.findIndex((id) => id === heir)
    if (index >= 0) {
      keyboard.focusProxy(index)
      return
    }
    ref.current?.focus()
    // React sends no blur for the lost entry, so the list cannot say that it lost the focus.
    setFocused(false)
  })

  // After the hook above, which reads what the commit before this one held.
  useLayoutEffect(() => {
    committed.current = {
      ids,
      tabStop: ids[keyboard.focusIndex],
      handled: handleTarget && elementKey(handleTarget.ref),
    }
  })

  return { root: { ref, ...keptFocus }, focused, setFocused }
}
