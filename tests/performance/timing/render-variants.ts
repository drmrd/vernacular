import type { QualityLevel, ViewStyle } from '../../../core'
import type { SceneSessionState } from '../../../bridge'

/** One view of the reference project whose 3D render time the timing command reports. */
export interface RenderVariant {
  readonly name: string
  readonly scope: SceneSessionState['scope']
  readonly lighting: ViewStyle
  readonly quality: QualityLevel
}

/**
 * The views that get timed, the planned default view (floor, daylight, full) first. The scope and the view style are the
 * product's own types, so a rename there breaks the build here.
 */
export const RENDER_VARIANTS: readonly RenderVariant[] = [
  { name: 'floor, daylight, full', scope: 'floor', lighting: 'daylight', quality: 'full' },
  { name: 'floor, daylight, plain', scope: 'floor', lighting: 'daylight', quality: 'plain' },
  { name: 'floor, drafting, full', scope: 'floor', lighting: 'drafting', quality: 'full' },
  { name: 'floor, drafting, plain', scope: 'floor', lighting: 'drafting', quality: 'plain' },
  { name: 'building, daylight, full', scope: 'building', lighting: 'daylight', quality: 'full' },
  { name: 'building, daylight, plain', scope: 'building', lighting: 'daylight', quality: 'plain' },
  { name: 'building, drafting, full', scope: 'building', lighting: 'drafting', quality: 'full' },
  { name: 'building, drafting, plain', scope: 'building', lighting: 'drafting', quality: 'plain' },
]

/** The view timed after each edit: the building in the drafting style at full quality. */
export function afterEditVariant(): RenderVariant {
  const variant = RENDER_VARIANTS.find(
    (each) => each.scope === 'building' && each.lighting === 'drafting' && each.quality === 'full',
  )
  if (variant === undefined) {
    throw new Error('No render variant shows the building in the drafting style at full quality')
  }
  return variant
}
