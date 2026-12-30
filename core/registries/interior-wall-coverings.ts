import { createRegistry, type Registry } from './registry'
import { surfacePattern, woodPattern } from './surface-pattern-builder'
import type { SurfacePattern } from './surface-patterns'

export type InteriorWallMaterial = 'plaster' | 'paper' | 'wood' | 'tile'

/** A surface pattern for the inside of a wall (ADR-0314). */
export interface InteriorWallCovering extends SurfacePattern {
  material: InteriorWallMaterial
}

export const INTERIOR_WALL_COVERING_REGISTRY_VERSION = 1

export const builtinInteriorWallCoverings: Registry<InteriorWallCovering> = createRegistry(
  INTERIOR_WALL_COVERING_REGISTRY_VERSION,
  [
    {
      ...surfacePattern({
        id: 'plaster',
        name: 'Plaster',
        hexes: ['#e9e3d6'],
        roughness: 0.9,
        motif: { kind: 'plain' },
      }),
      material: 'plaster',
    },
    // The repeats of the two papers are drawing choices; no source for a paper was read.
    {
      ...surfacePattern({
        id: 'striped-wallpaper',
        name: 'Striped wallpaper',
        hexes: ['#e6dcc4', '#a9b79a'],
        roughness: 0.85,
        motif: { kind: 'seams', seamSpacing: 90, seamWidth: 30 },
      }),
      material: 'paper',
    },
    {
      ...surfacePattern({
        id: 'diamond-wallpaper',
        name: 'Diamond wallpaper',
        hexes: ['#dfd3b8', '#8a5a4a'],
        roughness: 0.85,
        motif: {
          kind: 'diamonds',
          repeatWidth: 100,
          repeatHeight: 100,
          figureWidth: 36,
          figureHeight: 50,
        },
      }),
      material: 'paper',
    },
    // Old beadboard has a bead every 1-1/2 to 3 inches; this is the low end (38 mm).
    {
      ...woodPattern({
        id: 'beadboard',
        name: 'Beadboard',
        hex: '#ece7da',
        roughness: 0.5,
        motif: { kind: 'seams', seamSpacing: 38, seamWidth: 3 },
      }),
      material: 'wood',
    },
    // No source for the width of the boards was read.
    {
      ...woodPattern({
        id: 'horizontal-boards',
        name: 'Horizontal boards',
        hex: '#e8e4da',
        roughness: 0.55,
        motif: { kind: 'laps', exposure: 140, shadowWidth: 3 },
      }),
      material: 'wood',
    },
    // Tiles of 3 by 6 inches, in nominal sizes.
    {
      ...surfacePattern({
        id: 'subway-tile',
        name: 'Subway tile',
        hexes: ['#f1efe8', '#b9b5aa'],
        roughness: 0.2,
        motif: { kind: 'courses', unitWidth: 152, courseHeight: 76, stagger: 0.5, jointWidth: 2 },
      }),
      material: 'tile',
    },
    // Tiles of 4-1/4 inches, in nominal sizes.
    {
      ...surfacePattern({
        id: 'square-wall-tile',
        name: 'Square wall tile',
        hexes: ['#dfe6dc', '#b3b5aa'],
        roughness: 0.2,
        motif: { kind: 'courses', unitWidth: 108, courseHeight: 108, stagger: 0, jointWidth: 2 },
      }),
      material: 'tile',
    },
  ],
)
