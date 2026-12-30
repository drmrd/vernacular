import { createRegistry, type Registry } from './registry'
import { surfacePattern } from './surface-pattern-builder'
import type { SurfacePattern } from './surface-patterns'

/**
 * A floor wearing-surface pattern: the repeating material a floor is finished in
 * (wood plank, ceramic tile, parquet). It is a surface pattern, paired with the
 * `pattern` SurfaceTreatment variant (ADR-0056).
 */
export type FloorPattern = SurfacePattern

export const FLOOR_PATTERN_REGISTRY_VERSION = 1

export const builtinFloorPatterns: Registry<FloorPattern> = createRegistry(
  FLOOR_PATTERN_REGISTRY_VERSION,
  [
    // Oak plank with a darker grain line; a plank is roughly 150 mm wide.
    surfacePattern({
      id: 'plank',
      name: 'Wood plank',
      hexes: ['#a9824f', '#7c5a33'],
      roughness: 0.6,
      motif: { kind: 'courses', unitWidth: 1200, courseHeight: 150, stagger: 0.5, jointWidth: 2 },
    }),
    // Oak strip flooring; a strip is 2-1/4 inches (57 mm) wide.
    surfacePattern({
      id: 'wood-strip',
      name: 'Wood strip',
      hexes: ['#b98a4e', '#6e4c2a'],
      roughness: 0.55,
      motif: { kind: 'courses', unitWidth: 900, courseHeight: 57, stagger: 0.5, jointWidth: 2 },
    }),
    // Ceramic tile in a square grid with a pale grout joint; 300 mm tiles.
    surfacePattern({
      id: 'tile-grid',
      name: 'Tile grid',
      hexes: ['#cfc7ba', '#b8b0a3'],
      roughness: 0.3,
      motif: { kind: 'courses', unitWidth: 300, courseHeight: 300, stagger: 0, jointWidth: 4 },
    }),
    // Parquet hardwood in small interlocking blocks; a 100 mm module.
    surfacePattern({
      id: 'parquet',
      name: 'Parquet',
      hexes: ['#9c6f3d', '#caa06a'],
      roughness: 0.55,
      motif: { kind: 'blocks', blockSize: 100, slatsPerBlock: 4, lineWidth: 2 },
    }),
  ],
)
