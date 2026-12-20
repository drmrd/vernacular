import type { SnapPreferences } from './snap-preferences'
import type { Viewport } from './viewport'

/** The snap radius in millimeters: the preference radius in screen pixels at the viewport's zoom. */
export function snapRadiusMm(
  preferences: Pick<SnapPreferences, 'pixelRadius'>,
  viewport: Pick<Viewport, 'scale'>,
): number {
  return preferences.pixelRadius / viewport.scale
}
