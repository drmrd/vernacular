import { useCallback, useEffect } from 'react'
import { useSurfaceSelection } from '../../bridge'

/**
 * Drives the plan's transient face highlight from a selected wall face. While
 * mounted it highlights the selected face and clears the highlight on unmount;
 * the returned handler previews the side of a hovered chip and reverts to the
 * selected face when the pointer leaves the chips (undefined).
 */
export function useWallFaceHighlight(
  wallId: string,
  side: 'left' | 'right',
): (hoveredSide: 'left' | 'right' | undefined) => void {
  const surfaceSelection = useSurfaceSelection()
  useEffect(() => {
    surfaceSelection.highlight({ kind: 'wall-face', wallId, side })
    return () => surfaceSelection.clearHighlight()
  }, [surfaceSelection, wallId, side])
  return useCallback(
    (hoveredSide) => {
      surfaceSelection.highlight({ kind: 'wall-face', wallId, side: hoveredSide ?? side })
    },
    [surfaceSelection, wallId, side],
  )
}
