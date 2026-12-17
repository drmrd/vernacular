import type { Color } from '../color/color'
import type { SurfaceRef } from '../model/paint'
import type { PatternMotif } from '../patterns/pattern-motif'
import { builtinFloorPatterns } from './floor-patterns'
import { mergeRegistries, type Registry, type RegistryEntry } from './registry'
import { builtinRoofingPatterns } from './roofing'

/**
 * A repeating material a surface is finished in (wood plank, ceramic tile, wood shingles, slate, standing seams).
 * `colors` lists the base color first, then the line color. A picker stores
 * `motifUnitSize(pattern.motif)` as the treatment scale. `roughness` is the 3D
 * material roughness, and `motif` names the repeat structure the pattern draws.
 */
export interface SurfacePattern extends RegistryEntry {
  name: string
  colors: Color[]
  roughness: number
  motif: PatternMotif
}

export const builtinSurfacePatterns: Registry<SurfacePattern> = mergeRegistries(
  builtinFloorPatterns,
  builtinRoofingPatterns,
)

export function patternFamilyFor(
  surfaceKind: SurfaceRef['kind'],
): Registry<SurfacePattern> | undefined {
  if (surfaceKind === 'floor') return builtinFloorPatterns
  if (surfaceKind === 'roof-plane') return builtinRoofingPatterns
  return undefined
}
