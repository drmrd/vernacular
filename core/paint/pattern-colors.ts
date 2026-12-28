import type { Color } from '../color/color'
import { shadowColor } from '../color/operations'
import type { SurfaceTreatment } from '../model/paint'
import { builtinCladdingPatterns } from '../registries/claddings'
import { builtinInteriorWallCoverings } from '../registries/interior-wall-coverings'
import { getEntry } from '../registries/registry'

export type PatternFinish = Extract<SurfaceTreatment, { kind: 'pattern' }>

/** The pattern with `color` as its first color. The line of a wood finish becomes the shadow of it. */
export function patternInColor(treatment: PatternFinish, color: Color): SurfaceTreatment {
  const { patternId, colors } = treatment
  const wallPattern =
    getEntry(builtinCladdingPatterns, patternId) ??
    getEntry(builtinInteriorWallCoverings, patternId)
  const otherColors = wallPattern?.material === 'wood' ? [shadowColor(color)] : colors.slice(1)
  return { ...treatment, colors: [color, ...otherColors] }
}
