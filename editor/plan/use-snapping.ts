import { useCallback, useState } from 'react'
import type { Point } from '../../core'
import { snapPoint, type SnapResult } from './snap'
import { buildSnapContext, type SnappingInputs } from './snap-context'
import { useOptionalSnapPreferences } from './snap-preferences-context'

export { buildSnapContext } from './snap-context'

export interface Snapping {
  // The current snap to paint as an indicator, or null when nothing snaps.
  snap: SnapResult | null
  // Snap a raw world cursor to the best nearby feature, recording the result so
  // the indicator can repaint; returns the snapped point (or the raw cursor when
  // nothing snaps).
  resolve: (cursor: Point) => Point
  // Clear the indicator (for example when the pointer leaves the canvas).
  clear: () => void
}

/**
 * Snapping for wall drawing: resolves a freely moving cursor to the best nearby
 * feature and tracks the current snap so the plan can paint an indicator. The
 * snap math lives in the pure `snap` module; this hook only builds the context
 * from the live scene and viewport and holds the indicator state.
 */
export function useSnapping(inputs: SnappingInputs): Snapping {
  const [snap, setSnap] = useState<SnapResult | null>(null)
  const preferences = useOptionalSnapPreferences()

  const resolve = useCallback(
    (cursor: Point): Point => {
      const result = snapPoint(cursor, buildSnapContext(inputs, preferences))
      setSnap(result)
      return result ? result.point : cursor
    },
    [inputs, preferences],
  )

  const clear = useCallback(() => setSnap(null), [])

  return { snap, resolve, clear }
}
