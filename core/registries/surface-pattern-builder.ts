import { colorFromHex } from '../color/color'
import { shadowColor } from '../color/operations'
import type { PatternMotif } from '../patterns/pattern-motif'
import type { SurfacePattern } from './surface-patterns'

export interface SurfacePatternOptions {
  id: string
  name: string
  hexes: string[]
  roughness: number
  motif: PatternMotif
}

/** A pattern of wood, which has one color to choose. */
export type WoodPatternOptions = Omit<SurfacePatternOptions, 'hexes'> & { hex: string }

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

/** The lines between the boards of a wood finish are shadows, so one color gives both. */
export function woodPattern({ hex, ...pattern }: WoodPatternOptions): SurfacePattern {
  const color = colorFromHex(hex)
  return { ...pattern, colors: [color, shadowColor(color)] }
}
