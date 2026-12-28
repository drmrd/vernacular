import type { BrickSize, SurfaceTreatment } from '../model/paint'
import { requireRule } from '../model/require-rule'
import type { Project } from '../model/types'
import { DEFAULT_BRICK_SIZE } from '../registries/brick-sizes'
import { assertPositiveLength } from '../units/length-bounds'
import { isBrickBond } from './brick-size'
import type { PatternFinish } from './pattern-colors'

const BRICK_LENGTH_LABELS: readonly (readonly [keyof BrickSize, string])[] = [
  ['length', 'Brick length'],
  ['width', 'Brick width'],
  ['joint', 'Joint width'],
]

function brickOf({ brick }: PatternFinish): BrickSize {
  return brick ?? DEFAULT_BRICK_SIZE.brick
}

function requireBrickLengths(
  treatment: PatternFinish,
  storedBonds: readonly PatternFinish[],
): void {
  const brick = brickOf(treatment)
  for (const [name, label] of BRICK_LENGTH_LABELS) {
    const isStored = storedBonds.some((bond) => brickOf(bond)[name] === brick[name])
    if (!isStored) assertPositiveLength(brick[name], label)
  }
}

function requireJointFits(treatment: PatternFinish, storedBonds: readonly PatternFinish[]): void {
  const { scale } = treatment
  const brick = brickOf(treatment)
  const isFitStored = storedBonds.some((bond) => {
    const { length, joint } = brickOf(bond)
    return bond.scale === scale && length === brick.length && joint === brick.joint
  })
  requireRule(
    isFitStored || (brick.joint < scale && brick.joint < brick.length),
    'brick/joint-fits',
    'The joint must be thinner than a course and shorter than a brick',
  )
}

/**
 * A size out of range is taken when an entry of the project, under any key, already holds the same
 * pattern at that size, so an old file can still be edited: a surface that shows an inherited
 * pattern gets its own copy when one value changes. A bond takes its size and the lengths of its
 * brick from an entry in any bond, because a change of the bond keeps them. `stored` is the paint
 * before the command.
 */
export function requirePatternSize(treatment: SurfaceTreatment, stored: Project['paint']): void {
  if (treatment.kind !== 'pattern') return
  const { patternId, scale } = treatment
  const isBond = isBrickBond(treatment)
  const storedPatterns = Object.values(stored ?? {}).filter((entry) => entry.kind === 'pattern')
  const storedBonds = storedPatterns.filter(isBrickBond)
  const sizeHolders = isBond
    ? storedBonds
    : storedPatterns.filter((entry) => entry.patternId === patternId)
  const isStored = sizeHolders.some((entry) => entry.scale === scale)
  if (!isStored) assertPositiveLength(scale, 'Size')
  if (!isBond) return
  requireBrickLengths(treatment, storedBonds)
  requireJointFits(treatment, storedBonds)
}
