import { useOptionalSnapPreferences } from './snap-preferences-context'
import { useSnapRadiusMm } from './use-snap-radius'

/**
 * How far from the cursor, in millimeters, a snap target may lie to catch it: the snap radius at the
 * current zoom. Undefined when snapping is turned off.
 */
export function useSnapToleranceMm(): number | undefined {
  const radiusMm = useSnapRadiusMm()
  return useOptionalSnapPreferences().enabled ? radiusMm : undefined
}
