import { useOptionalSnapPreferences } from './snap-preferences-context'
import { useViewport } from './viewport-context'

/**
 * How far from the cursor, in millimeters, a snap target may lie to catch it: the preference radius
 * in screen pixels at the current zoom. Undefined when snapping is turned off.
 */
export function useSnapToleranceMm(): number | undefined {
  const { viewport } = useViewport()
  const preferences = useOptionalSnapPreferences()
  return preferences.enabled ? preferences.pixelRadius / viewport.scale : undefined
}
