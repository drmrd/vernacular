import { colorFromHex } from '../color/color'
import type { PatternMotif } from '../patterns/pattern-motif'
import type { SurfacePattern } from './surface-patterns'

export interface SurfacePatternOptions {
  id: string
  name: string
  hexes: string[]
  roughness: number
  motif: PatternMotif
}

export const surfacePattern = ({
  id,
  name,
  hexes,
  roughness,
  motif,
}: SurfacePatternOptions): SurfacePattern => ({
  id,
  name,
  colors: hexes.map((hex) => colorFromHex(hex)),
  roughness,
  motif,
})
