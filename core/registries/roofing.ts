import { colorFromHex } from '../color/color'
import type { PatternMotif } from '../patterns/pattern-motif'
import { createRegistry, type Registry } from './registry'
import type { SurfacePattern } from './surface-patterns'

export const ROOFING_PATTERN_REGISTRY_VERSION = 1

interface RoofingPatternOptions {
  id: string
  name: string
  hexes: string[]
  roughness: number
  motif: PatternMotif
}

const roofingPattern = ({
  id,
  name,
  hexes,
  roughness,
  motif,
}: RoofingPatternOptions): SurfacePattern => ({
  id,
  name,
  colors: hexes.map((hex) => colorFromHex(hex)),
  scale: 1,
  roughness,
  motif,
})

export const builtinRoofingPatterns: Registry<SurfacePattern> = createRegistry(
  ROOFING_PATTERN_REGISTRY_VERSION,
  [
    // Weathered cedar shingles in staggered courses with dark joints.
    roofingPattern({
      id: 'wood-shingles',
      name: 'Wood shingles',
      hexes: ['#7a5c42', '#4a3626'],
      roughness: 0.85,
      motif: { kind: 'courses', unitWidth: 150, courseHeight: 140, stagger: 0.5, jointWidth: 6 },
    }),
    // Blue-gray slate tiles in staggered courses with dark joints.
    roofingPattern({
      id: 'slate',
      name: 'Slate',
      hexes: ['#5d6b78', '#38424b'],
      roughness: 0.5,
      motif: { kind: 'courses', unitWidth: 250, courseHeight: 200, stagger: 0.5, jointWidth: 4 },
    }),
    // Painted gray standing-seam metal panels with slightly lighter raised seams.
    roofingPattern({
      id: 'standing-seam-metal',
      name: 'Standing-seam metal',
      hexes: ['#8a9096', '#9fa5ab'],
      roughness: 0.35,
      motif: { kind: 'seams', seamSpacing: 430, seamWidth: 25 },
    }),
  ],
)
