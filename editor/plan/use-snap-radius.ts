import { snapRadiusMm } from './snap-radius'
import { useOptionalSnapPreferences } from './snap-preferences-context'
import { useViewport } from './viewport-context'

/** The snap radius in millimeters at the current zoom, whether or not snapping is turned on. */
export function useSnapRadiusMm(): number {
  const { viewport } = useViewport()
  return snapRadiusMm(useOptionalSnapPreferences(), viewport)
}
