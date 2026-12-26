import type { Color } from '../color/color'
import { shadowColor } from '../color/operations'
import { patternTreatment, type SurfaceTreatment } from '../model/paint'
import { builtinCladdingPatterns } from '../registries/claddings'
import { getEntry } from '../registries/registry'

export type PatternFinish = Extract<SurfaceTreatment, { kind: 'pattern' }>

/** The pattern with `color` as its first color. The line of a wood cladding becomes the shadow of it. */
export function patternInColor(treatment: PatternFinish, color: Color): SurfaceTreatment {
  const { patternId, scale, colors } = treatment
  const isWood = getEntry(builtinCladdingPatterns, patternId)?.material === 'wood'
  const otherColors = isWood ? [shadowColor(color)] : colors.slice(1)
  return patternTreatment(patternId, scale, [color, ...otherColors])
}
