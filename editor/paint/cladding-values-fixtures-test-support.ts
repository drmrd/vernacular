import {
  builtinCladdingPatterns,
  builtinPalettes,
  exteriorRegionRef,
  getEntry,
  motifUnitSize,
  patternTreatment,
  surfaceKey,
  type Color,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'

export const LEFT = exteriorRegionRef('wall-1', 'left')
export const OTHER = exteriorRegionRef('wall-2', 'left')

const NAMED = Object.values(builtinPalettes.entries).flatMap((palette) => palette.colors)

/** Palette colors whose name and hex no other chip has, so that one chip answers to each. */
export const DISTINCT_COLORS = NAMED.filter(
  (one) =>
    NAMED.filter((other) => other.name === one.name || other.color.srgbHex === one.color.srgbHex)
      .length === 1,
)

/** The cladding as a first pick stores it, at the unit size given or its own. */
export function claddingOf(patternId: string, scale?: number, colors?: Color[]): SurfaceTreatment {
  const entry = getEntry(builtinCladdingPatterns, patternId)!
  return patternTreatment(patternId, scale ?? motifUnitSize(entry.motif), colors ?? entry.colors)
}

/** A paint map that holds each of these entries. */
export const paintOf = (...entries: [SurfaceRef, SurfaceTreatment][]) =>
  Object.fromEntries(entries.map(([ref, treatment]) => [surfaceKey(ref), treatment]))
