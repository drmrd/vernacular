import { BRICK_BONDS } from './brick-bonds'
import { createRegistry, type Registry } from './registry'
import { surfacePattern, woodPattern, type WoodPatternOptions } from './surface-pattern-builder'
import type { SurfacePattern } from './surface-patterns'

export type CladdingMaterial = 'brick' | 'stone' | 'stucco' | 'wood'

/** A surface pattern for the outdoor side of a wall, or for a chimney stack if it is not wood (ADR-0296). */
export interface CladdingPattern extends SurfacePattern {
  material: CladdingMaterial
}

export const CLADDING_PATTERN_REGISTRY_VERSION = 1

function woodSiding(siding: WoodPatternOptions): CladdingPattern {
  return { ...woodPattern(siding), material: 'wood' }
}

export const builtinCladdingPatterns: Registry<CladdingPattern> = createRegistry(
  CLADDING_PATTERN_REGISTRY_VERSION,
  [
    {
      ...surfacePattern({
        id: 'stucco',
        name: 'Stucco',
        hexes: ['#d8d0c0'],
        roughness: 0.95,
        motif: { kind: 'plain' },
      }),
      material: 'stucco',
    },
    // Bevel siding of 6 inch nominal width, which shows 4-1/2 inches (114 mm) of each board.
    woodSiding({
      id: 'clapboard',
      name: 'Clapboard siding',
      hex: '#e8e4da',
      roughness: 0.6,
      motif: { kind: 'laps', exposure: 114, shadowWidth: 6 },
    }),
    // The unit and the course of the roofing wood shingles; no source for a wall exposure was read.
    woodSiding({
      id: 'shingle-siding',
      name: 'Shingle siding',
      hex: '#7a5c42',
      roughness: 0.85,
      motif: { kind: 'courses', unitWidth: 150, courseHeight: 140, stagger: 0.5, jointWidth: 6 },
    }),
    // Battens of 1 by 3 inches on boards of 1 by 10 inches, in nominal sizes.
    woodSiding({
      id: 'board-and-batten',
      name: 'Board and batten',
      hex: '#e8e4da',
      roughness: 0.6,
      motif: { kind: 'battens', spacing: 254, battenWidth: 76, shadowWidth: 6 },
    }),
    {
      ...surfacePattern({
        id: 'coursed-stone',
        name: 'Coursed stone',
        hexes: ['#9a968c', '#c9c4b6'],
        roughness: 0.9,
        motif: { kind: 'courses', unitWidth: 700, courseHeight: 350, stagger: 0.5, jointWidth: 10 },
      }),
      material: 'stone',
    },
    ...BRICK_BONDS,
  ],
)

/** The claddings a chimney stack lists: every cladding whose material is not wood, in registry order. */
export const builtinMasonryCladdings: Registry<CladdingPattern> = createRegistry(
  builtinCladdingPatterns.version,
  Object.values(builtinCladdingPatterns.entries).filter(({ material }) => material !== 'wood'),
)
