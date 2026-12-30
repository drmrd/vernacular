import type { Color } from '../color/color'
import { patternTreatment, type SurfaceRef, type SurfaceTreatment } from '../model/paint'
import type { PatternMotif } from '../patterns/pattern-motif'
import { motifUnitSize } from '../patterns/pattern-tiling'
import { DEFAULT_BRICK_SIZE } from './brick-sizes'
import { builtinCladdingPatterns, builtinMasonryCladdings } from './claddings'
import { builtinFloorPatterns } from './floor-patterns'
import { builtinInteriorWallCoverings } from './interior-wall-coverings'
import { mergeRegistries, type Registry, type RegistryEntry } from './registry'
import { builtinRoofingPatterns } from './roofing'

/**
 * A repeating material a surface is finished in (wood plank, ceramic tile, wood
 * shingles, slate, standing seams, clapboard).
 * `colors` lists the base color first, then the line color. `roughness` is the 3D
 * material roughness, and `motif` names the repeat structure the pattern draws.
 *
 * An entry has no scale of its own. The `scale` of a `pattern` treatment is the motif unit
 * size in millimeters (`motifUnitSize(motif)`: for example the course height or the seam
 * spacing), and a picker stores `motifUnitSize(pattern.motif)` for the size it offers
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
  mergeRegistries(
    mergeRegistries(builtinFloorPatterns, builtinRoofingPatterns),
    builtinCladdingPatterns,
  ),
  builtinInteriorWallCoverings,
)

/**
 * Whether a surface takes every cladding, wood siding included: an outdoor wall face, a story, an
 * area outdoors, or a gable from outside. A chimney takes only the masonry ones, through
 * `patternFamilyFor`.
 */
export function takesCladding(surface: SurfaceRef): boolean {
  return (
    surface.kind === 'story-exterior' ||
    (surface.kind === 'finish-region' && surface.scope === 'story-exterior') ||
    (surface.kind === 'wall-face' && surface.region === 'exterior') ||
    (surface.kind === 'gable-wall' && surface.side === 'outside')
  )
}

/**
 * Whether a surface is one that interior coverings finish: the walls of a room or a story, an area
 * of a room, a whole wall side, or a gable from inside.
 */
function takesInteriorCovering(surface: SurfaceRef): boolean {
  return (
    surface.kind === 'room-walls' ||
    surface.kind === 'story-walls' ||
    (surface.kind === 'finish-region' && surface.scope === 'room') ||
    (surface.kind === 'wall-face' && surface.region === undefined) ||
    (surface.kind === 'gable-wall' && surface.side === 'inside')
  )
}

/**
 * The pattern family a picker lists for a surface: claddings and interior coverings for the
 * surfaces that take them, floor patterns for `floor` and `room-floor`, roofing for `roof-plane`
 * and the `roof-deck`, and the masonry claddings for a `chimney`. Undefined means the surface
 * offers no patterns.
 */
export function patternFamilyFor(surface: SurfaceRef): Registry<SurfacePattern> | undefined {
  if (takesCladding(surface)) return builtinCladdingPatterns
  if (takesInteriorCovering(surface)) return builtinInteriorWallCoverings
  if (surface.kind === 'floor' || surface.kind === 'room-floor') return builtinFloorPatterns
  if (surface.kind === 'roof-plane' || surface.kind === 'roof-deck') return builtinRoofingPatterns
  if (surface.kind === 'chimney') return builtinMasonryCladdings
  return undefined
}

/**
 * The treatment that finishes a surface in `pattern` at the motif's own unit size. For a bond, it
 * holds the default brick and its course height.
 */
export function treatmentForPattern(pattern: SurfacePattern): SurfaceTreatment {
  const { id, motif, colors } = pattern
  if (motif.kind !== 'bond') return patternTreatment(id, motifUnitSize(motif), colors)
  const { brick, courseHeight } = DEFAULT_BRICK_SIZE
  return { kind: 'pattern', patternId: id, scale: courseHeight, colors, brick }
}
