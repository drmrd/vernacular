import type { Color } from '../color/color'
import type { PatternMotif } from '../patterns/pattern-motif'
import type { RegistryEntry } from './registry'

/**
 * A repeating material a surface is finished in (wood shingles, slate, standing seams).
 * `colors` lists the base color first, then the line color. `scale` is the default
 * treatment scale, a multiplier on the motif's repeat cell. `roughness` is the 3D
 * material roughness, and `motif` names the repeat structure the pattern draws.
 */
export interface SurfacePattern extends RegistryEntry {
  name: string
  colors: Color[]
  scale: number
  roughness: number
  motif: PatternMotif
}
