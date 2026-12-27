import { bondAtSize, type BondMotif } from '../patterns/bond-raster'
import type { BondCourse, BondStep } from '../patterns/pattern-motif'
import { DEFAULT_BRICK_SIZE } from './brick-sizes'
import type { CladdingPattern } from './claddings'
import { surfacePattern } from './surface-pattern-builder'

const STRETCHERS: BondCourse = { units: ['stretcher'], shift: [] }
const ALTERNATE_BRICKS: BondCourse = { units: ['stretcher', 'header'], shift: [] }
const HEADERS_MOVED_BY_HALF: BondCourse = { units: ['header'], shift: ['half-header'] }

const moved = (course: BondCourse, ...shift: BondStep[]): BondCourse => ({ ...course, shift })

/**
 * One header and not half a stretcher: with three headers to a stretcher, half a stretcher would
 * put a joint of the header course over a joint of the course below.
 */
const STRETCHERS_MOVED_BY_A_HEADER = moved(STRETCHERS, 'half-header', 'half-header')

/** `bondAtSize` replaces each of these lengths. */
const NO_SIZE = { stretcherModule: 0, headersPerStretcher: 0, courseHeight: 0, jointWidth: 0 }

function brickBond(id: string, name: string, courses: BondMotif['courses']): CladdingPattern {
  return {
    ...surfacePattern({
      id,
      name,
      hexes: ['#8e4a3a', '#cfc8b8'],
      roughness: 0.9,
      motif: bondAtSize({ kind: 'bond', ...NO_SIZE, courses }, DEFAULT_BRICK_SIZE),
    }),
    material: 'brick',
  }
}

// The courses of each bond, bottom course first, follow BIA Technical Note 30, "Bonds and Patterns
// in Brickwork" (1999). Its Figure 3 draws the one-third running bond.
export const BRICK_BONDS: readonly CladdingPattern[] = [
  brickBond('brick-running-bond', 'Running bond', [
    STRETCHERS,
    moved(STRETCHERS, 'half-stretcher'),
  ]),
  brickBond('brick-one-third-running-bond', 'One-third running bond', [
    STRETCHERS,
    moved(STRETCHERS, 'third-stretcher'),
  ]),
  brickBond('brick-common-bond', 'Common bond', [
    STRETCHERS,
    STRETCHERS_MOVED_BY_A_HEADER,
    STRETCHERS,
    STRETCHERS_MOVED_BY_A_HEADER,
    STRETCHERS,
    STRETCHERS_MOVED_BY_A_HEADER,
    HEADERS_MOVED_BY_HALF,
  ]),
  brickBond('brick-english-bond', 'English bond', [STRETCHERS, HEADERS_MOVED_BY_HALF]),
  brickBond('brick-flemish-bond', 'Flemish bond', [
    ALTERNATE_BRICKS,
    moved(ALTERNATE_BRICKS, 'half-stretcher', 'half-header'),
  ]),
  brickBond('brick-stack-bond', 'Stack bond', [STRETCHERS]),
]
