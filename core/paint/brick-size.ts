import type { BrickSize, SurfaceTreatment } from '../model/paint'
import { bondAtSize, type LaidBrick } from '../patterns/bond-raster'
import type { PatternMotif } from '../patterns/pattern-motif'
import {
  builtinBrickSizes,
  DEFAULT_BRICK_SIZE,
  type NamedBrickSize,
} from '../registries/brick-sizes'
import { getEntry } from '../registries/registry'
import {
  builtinSurfacePatterns,
  type SurfacePattern,
  treatmentForPattern,
} from '../registries/surface-patterns'
import type { PatternFinish } from './pattern-colors'

/** Half of the last digit that a length field shows in inches, and the rounding of the registry. */
const SAME_LENGTH_TOLERANCE_MM = 0.2

/** Whether a treatment is laid in bricks. The `brick` of any other pattern means nothing. */
export function isBrickBond({ patternId }: PatternFinish): boolean {
  return getEntry(builtinSurfacePatterns, patternId)?.motif.kind === 'bond'
}

function isDrawableLength(mm: number): boolean {
  return Number.isFinite(mm) && mm > 0
}

function canBeDrawn({ length, width, joint }: BrickSize): boolean {
  return [length, width, joint].every(isDrawableLength)
}

function laidBrickOfBond({ brick, scale }: PatternFinish): LaidBrick {
  return {
    brick: brick !== undefined && canBeDrawn(brick) ? brick : DEFAULT_BRICK_SIZE.brick,
    courseHeight: scale,
  }
}

/** The brick a treatment is laid in, or undefined when its pattern is no bond. */
export function laidBrickOf(treatment: PatternFinish): LaidBrick | undefined {
  return isBrickBond(treatment) ? laidBrickOfBond(treatment) : undefined
}

function isSameLength(one: number, other: number): boolean {
  return Math.abs(one - other) <= SAME_LENGTH_TOLERANCE_MM
}

/**
 * The listed size that a bond is laid in, or undefined for a typed size. The width of a brick
 * does not count, because no field shows it.
 */
export function namedBrickSizeOf(treatment: PatternFinish): NamedBrickSize | undefined {
  const laid = laidBrickOf(treatment)
  if (laid === undefined) return undefined
  return Object.values(builtinBrickSizes.entries).find(
    ({ brick, courseHeight }) =>
      isSameLength(brick.length, laid.brick.length) &&
      isSameLength(brick.joint, laid.brick.joint) &&
      isSameLength(courseHeight, laid.courseHeight),
  )
}

/** The same bond and colors in another brick, its joint and its course. */
export function inBrickSize(
  treatment: PatternFinish,
  { brick, courseHeight }: LaidBrick,
): PatternFinish {
  return { ...treatment, scale: courseHeight, brick }
}

/** What choosing `pattern` stores on a surface that shows `present` now. */
export function treatmentInPattern(
  pattern: SurfacePattern,
  present: SurfaceTreatment | undefined,
): SurfaceTreatment {
  const staysInBrick =
    pattern.motif.kind === 'bond' && present?.kind === 'pattern' && isBrickBond(present)
  return staysInBrick ? { ...present, patternId: pattern.id } : treatmentForPattern(pattern)
}

/**
 * The motif a treatment draws: a bond at its stored size, any other motif as it is. A course that
 * cannot be drawn is drawn at the default height.
 */
export function drawnMotif({ motif }: SurfacePattern, treatment: PatternFinish): PatternMotif {
  if (motif.kind !== 'bond') return motif
  const { brick, courseHeight } = laidBrickOfBond(treatment)
  return bondAtSize(motif, {
    brick,
    courseHeight: isDrawableLength(courseHeight) ? courseHeight : DEFAULT_BRICK_SIZE.courseHeight,
  })
}
