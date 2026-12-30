import { useEffect, useState } from 'react'
import { surfaceKey, type SurfaceRef } from '../../core'
import { useSurfaceSelection } from '../../bridge'

/**
 * Drives the plan's transient face highlight from a switch between faces. While mounted it
 * highlights the face shown and clears the highlight on unmount; the returned handler previews the
 * face of the option under the pointer and goes back to the face shown when the pointer leaves the
 * options (null).
 */
export function useWallFaceHighlight(
  shown: SurfaceRef,
  surfaceOf: (option: string) => SurfaceRef | undefined,
): (hovered: string | null) => void {
  const surfaceSelection = useSurfaceSelection()
  // A caller may build an equal ref at each render. Keeping the first one stops the effect from
  // running again, which would take the highlight away from a pointer on the plan.
  const [held, setHeld] = useState(shown)
  if (surfaceKey(shown) !== surfaceKey(held)) setHeld(shown)

  useEffect(() => {
    surfaceSelection.highlight(held)
    return () => surfaceSelection.clearHighlight()
  }, [surfaceSelection, held])

  return (hovered) => {
    const preview = hovered === null ? undefined : surfaceOf(hovered)
    surfaceSelection.highlight(preview ?? held)
  }
}
