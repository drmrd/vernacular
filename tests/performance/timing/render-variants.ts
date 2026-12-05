import type { ViewStyle } from '../../../core'
import type { SceneSessionState } from '../../../bridge'

/** One view of the reference project whose 3D render time the timing command reports. */
export interface RenderVariant {
  readonly name: string
  readonly scope: SceneSessionState['scope']
  readonly lighting: ViewStyle
}

/**
 * The views that get timed, default view first. The scope and the view style are the
 * product's own types, so a rename there breaks the build here. Later work extends this
 * one list with styles and quality levels.
 */
export const RENDER_VARIANTS: readonly RenderVariant[] = [
  { name: 'floor, drafting', scope: 'floor', lighting: 'drafting' },
  { name: 'floor, daylight', scope: 'floor', lighting: 'daylight' },
  { name: 'building, drafting', scope: 'building', lighting: 'drafting' },
  { name: 'building, daylight', scope: 'building', lighting: 'daylight' },
]

/** The view timed after each edit: the building in the drafting style. */
export function afterEditVariant(): RenderVariant {
  const variant = RENDER_VARIANTS.find(
    (each) => each.scope === 'building' && each.lighting === 'drafting',
  )
  if (variant === undefined) {
    throw new Error('No render variant shows the building in the drafting style')
  }
  return variant
}
