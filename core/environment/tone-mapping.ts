import type { ViewStyle } from './environment-state'

/**
 * The tone-mapping curve applied to the rendered image. `agx` is the AgX filmic
 * operator; `neutral` is Khronos PBR Neutral, which preserves base color.
 */
export type ToneMappingOperator = 'agx' | 'neutral'

/**
 * Chooses the tone-mapping operator for a view style. Daylight spans a
 * dynamic range wide enough that its highlights need the AgX filmic curve to roll off, so
 * daylight maps to `agx`; drafting keeps Khronos PBR Neutral, the hue-preserving operator
 * fixed for the color-managed renderer (ADR-0142).
 *
 * The color check overrides both styles with `neutral`. It reads paint hue against a
 * reference white, and a filmic curve skews hue as a surface brightens, so the
 * hue-preserving operator wins over the style whenever the check is on.
 */
export function toneMappingOperatorFor(style: ViewStyle, colorCheck: boolean): ToneMappingOperator {
  if (colorCheck) return 'neutral'
  return style === 'daylight' ? 'agx' : 'neutral'
}
