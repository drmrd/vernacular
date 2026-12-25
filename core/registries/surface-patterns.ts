import type { Color } from '../color/color'
import { patternTreatment, type SurfaceRef, type SurfaceTreatment } from '../model/paint'
import type { PatternMotif } from '../patterns/pattern-motif'
import { motifUnitSize } from '../patterns/pattern-tiling'
import { builtinFloorPatterns } from './floor-patterns'
import { mergeRegistries, type Registry, type RegistryEntry } from './registry'
import { builtinRoofingPatterns } from './roofing'

/**
 * A repeating material a surface is finished in (wood plank, ceramic tile, wood
 * shingles, slate, standing seams).
 * `colors` lists the base color first, then the line color. `roughness` is the 3D
 * material roughness, and `motif` names the repeat structure the pattern draws.
 *
 * An entry has no scale of its own. The `scale` of a `pattern` treatment is the motif unit
 * size in millimeters (`motifUnitSize(motif)`: the course height, the seam spacing, or the
 * block size), and a picker stores `motifUnitSize(pattern.motif)` for the size it offers
 * (ADR-0270).
 */
export interface SurfacePattern extends RegistryEntry {
  name: string
  colors: Color[]
  roughness: number
  motif: PatternMotif
}

/**
 * Every built-in pattern of every family, found by id with `getEntry`. Ids are unique
 * across families (a test pins it), so no family overrides another.
 */
export const builtinSurfacePatterns: Registry<SurfacePattern> = mergeRegistries(
  builtinFloorPatterns,
  builtinRoofingPatterns,
)

/**
 * The pattern family a picker lists for a surface kind: floor patterns for `floor` and
 * `room-floor`, roofing for `roof-plane` and the `roof-deck`. Undefined means the surface kind
 * offers no patterns.
 */
export function patternFamilyFor(
  surfaceKind: SurfaceRef['kind'],
): Registry<SurfacePattern> | undefined {
  if (surfaceKind === 'floor' || surfaceKind === 'room-floor') return builtinFloorPatterns
  if (surfaceKind === 'roof-plane' || surfaceKind === 'roof-deck') return builtinRoofingPatterns
  return undefined
}

/** The treatment that finishes a surface in `pattern` at the motif's own unit size. */
export function treatmentForPattern(pattern: SurfacePattern): SurfaceTreatment {
  return patternTreatment(pattern.id, motifUnitSize(pattern.motif), pattern.colors)
}
