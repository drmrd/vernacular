import { describe, expect, it } from 'vitest'
import type { BondUnit } from '../index'
import {
  bondAtSize,
  bondCellSize,
  bondCourseBricks,
  type BondBrick,
  type BondMotif,
} from '../patterns/bond-raster'
import { builtinBrickSizes, DEFAULT_BRICK_SIZE } from './brick-sizes'
import { builtinCladdingPatterns, type CladdingPattern } from './claddings'
import { getEntry } from './registry'
import { builtinSurfacePatterns, treatmentForPattern } from './surface-patterns'

const RUNNING = 'brick-running-bond'
const THIRD = 'brick-one-third-running-bond'
const COMMON = 'brick-common-bond'
const ENGLISH = 'brick-english-bond'
const FLEMISH = 'brick-flemish-bond'
const STACK = 'brick-stack-bond'

const BONDS = [
  { id: RUNNING, name: 'Running bond' },
  { id: THIRD, name: 'One-third running bond' },
  { id: COMMON, name: 'Common bond' },
  { id: ENGLISH, name: 'English bond' },
  { id: FLEMISH, name: 'Flemish bond' },
  { id: STACK, name: 'Stack bond' },
]
const OVERLAPPING = [RUNNING, THIRD, COMMON, ENGLISH, FLEMISH]
const SIZE_IDS = Object.keys(builtinBrickSizes.entries)
const WALL_CLADDINGS = 5
const TOLERANCE_MM = 0.01

function entryOf(id: string): CladdingPattern {
  const entry = getEntry(builtinCladdingPatterns, id)
  if (!entry) throw new Error(`cladding ${id} is not listed`)
  return entry
}

function bondOf(id: string): BondMotif {
  const { motif } = entryOf(id)
  if (motif.kind !== 'bond') throw new Error(`cladding ${id} is not a bond`)
  return motif
}

const laidIn = (id: string, sizeId: string): BondMotif =>
  bondAtSize(bondOf(id), getEntry(builtinBrickSizes, sizeId)!)

const coursesOf = (motif: BondMotif): (readonly BondBrick[])[] =>
  motif.courses.map((_, index) => bondCourseBricks(motif, index))

/** The units of each course, so `stretcher+header` for a course that holds both. */
const unitsOf = (motif: BondMotif): string[] =>
  coursesOf(motif).map((bricks) => [...new Set(bricks.map(({ kind }) => kind))].join('+'))

/** The distance between two places along a course, which goes on past the edge of the cell. */
function apart(first: number, second: number, cellWidth: number): number {
  const along = (((first - second) % cellWidth) + cellWidth) % cellWidth
  return Math.min(along, cellWidth - along)
}

/** By course, how far each brick starts from the nearest start in the next course. */
function startGaps(motif: BondMotif): number[][] {
  const { width } = bondCellSize(motif)
  const courses = coursesOf(motif)
  return courses.map((bricks, index) => {
    const next = courses[(index + 1) % courses.length]!
    return bricks.map(({ start }) =>
      Math.min(...next.map((other) => apart(start, other.start, width))),
    )
  })
}

/** By stretcher course of a bond with one header course, the start gaps to a stretcher course over it. */
function gapsAmongStretcherCourses(motif: BondMotif): number[][] {
  const units = unitsOf(motif)
  const header = units.indexOf('header')
  const below = (header + units.length - 1) % units.length
  return startGaps(motif).filter((_, index) => index !== header && index !== below)
}

const otherThan = (gaps: number[], expected: number): number[] =>
  gaps.filter((gap) => Math.abs(gap - expected) > TOLERANCE_MM)

const centerOf = ({ start, length }: BondBrick): number => start + length / 2

const ofKind = (motif: BondMotif, courseIndex: number, unit: BondUnit): BondBrick[] =>
  bondCourseBricks(motif, courseIndex).filter(({ kind }) => kind === unit)

/** For each header of one course, what its center stands over in another course. */
function headersOver(motif: BondMotif, headerCourse: number, stretcherCourse: number) {
  const { width } = bondCellSize(motif)
  const stretchers = ofKind(motif, stretcherCourse, 'stretcher')
  const meets = (first: number, second: number) => apart(first, second, width) <= TOLERANCE_MM
  return ofKind(motif, headerCourse, 'header').map((header) => ({
    middle: stretchers.some((stretcher) => meets(centerOf(header), centerOf(stretcher))),
    joint: stretchers.some((stretcher) => meets(centerOf(header), stretcher.start)),
  }))
}

function expectCell(motif: BondMotif, width: number, height: number): void {
  const cell = bondCellSize(motif)
  expect(cell.width).toBeCloseTo(width, 6)
  expect(cell.height).toBeCloseTo(height, 6)
}

describe('the brick bonds among the claddings', () => {
  it('lists the six bonds after the five earlier claddings, in this order', () => {
    const added = Object.values(builtinCladdingPatterns.entries).slice(WALL_CLADDINGS)

    expect(added.map(({ id, name }) => ({ id, name }))).toEqual(BONDS)
    expect(Object.keys(builtinCladdingPatterns.entries).slice(WALL_CLADDINGS)).toEqual(
      BONDS.map(({ id }) => id),
    )
  })

  it.each(BONDS)('makes $name a brick bond in two colors with a roughness', ({ id }) => {
    const { material, motif, colors, roughness } = entryOf(id)

    expect(material).toBe('brick')
    expect(motif.kind).toBe('bond')
    expect(colors).toHaveLength(2)
    expect(roughness).toBeGreaterThanOrEqual(0)
    expect(roughness).toBeLessThanOrEqual(1)
  })

  it.each(BONDS)('finds $name by id among all the surface patterns', ({ id }) => {
    expect(getEntry(builtinSurfacePatterns, id)).toBe(entryOf(id))
  })
})

describe('the size of a new brick bond', () => {
  it.each(BONDS)(
    'lays $name in the modular brick, 3 courses in 8 in. (BIA Technical Note 10, Table 1)',
    ({ id }) => {
      const motif = bondOf(id)

      expect(motif.stretcherModule).toBeCloseTo(203.2, 6)
      expect(motif.headersPerStretcher).toBe(2)
      expect(motif.jointWidth).toBe(9.5)
      expect(motif.courseHeight).toBe(67.7)
      expect(motif).toEqual(bondAtSize(motif, DEFAULT_BRICK_SIZE))
      expect(Math.abs(3 * motif.courseHeight - motif.stretcherModule)).toBeLessThanOrEqual(0.2)
      expect(treatmentForPattern(entryOf(id))).toMatchObject({ scale: 67.7 })
    },
  )
})

describe('the layout of each brick bond', () => {
  it('lays running bond in stretchers, moved by half (BIA Technical Notes 10 and 30)', () => {
    const motif = bondOf(RUNNING)

    expect(unitsOf(motif)).toEqual(['stretcher', 'stretcher'])
    expect(otherThan(startGaps(motif).flat(), 101.6)).toEqual([])
    expectCell(motif, 203.2, 135.4)
  })

  it('lays one-third running bond in stretchers, moved by a third (BIA Technical Note 30)', () => {
    const motif = bondOf(THIRD)

    expect(unitsOf(motif)).toEqual(['stretcher', 'stretcher'])
    expect(otherThan(startGaps(motif).flat(), 203.2 / 3)).toEqual([])
    expectCell(motif, 203.2, 135.4)
    expect(coursesOf(motif)).not.toEqual(coursesOf(bondOf(RUNNING)))
  })

  it('lays English bond in courses of headers and of stretchers (BIA Technical Note 30)', () => {
    const motif = bondOf(ENGLISH)
    const units = unitsOf(motif)
    const headers = headersOver(motif, units.indexOf('header'), units.indexOf('stretcher'))

    expect([...units].sort()).toEqual(['header', 'stretcher'])
    expect(headers.filter(({ middle, joint }) => middle === joint)).toEqual([])
    expect(headers.some(({ middle }) => middle)).toBe(true)
    expect(headers.some(({ joint }) => joint)).toBe(true)
    expectCell(motif, 203.2, 135.4)
  })

  it('lays stack bond with every joint over the one below (BIA Technical Note 30)', () => {
    const motif = bondOf(STACK)

    expect(unitsOf(motif)).toEqual(['stretcher'])
    expectCell(motif, 203.2, 67.7)
  })
})

describe('the layout of common and Flemish bond', () => {
  it('lays common bond with a header course every seventh course (BIA Technical Note 30)', () => {
    const motif = bondOf(COMMON)
    const units = unitsOf(motif)
    const header = units.indexOf('header')
    const below = (header + units.length - 1) % units.length
    const amongStretchers = gapsAmongStretcherCourses(motif)
    const headers = headersOver(motif, header, below)

    expect(units.filter((unit) => unit === 'stretcher')).toHaveLength(6)
    expect(units).toHaveLength(7)
    expect(amongStretchers).toHaveLength(5)
    expect(otherThan(amongStretchers.flat(), 101.6)).toEqual([])
    expect(headers).not.toHaveLength(0)
    expect(headers.filter(({ middle, joint }) => !middle && !joint)).toEqual([])
    expectCell(motif, 203.2, 473.9)
  })

  it('lays Flemish bond with headers over stretchers (BIA Technical Note 30)', () => {
    const motif = bondOf(FLEMISH)

    for (const bricks of coursesOf(motif)) {
      const next = bricks.map((_, index) => bricks[(index + 1) % bricks.length]!.kind)
      expect(bricks.filter(({ kind }, index) => kind === next[index])).toEqual([])
    }
    expect(headersOver(motif, 0, 1).map(({ middle }) => middle)).toEqual([true])
    expect(headersOver(motif, 1, 0).map(({ middle }) => middle)).toEqual([true])
    expectCell(motif, 304.8, 135.4)
  })
})

describe('the brick bonds at every listed size', () => {
  it.each(SIZE_IDS)(
    'overlaps neighboring courses by half a header or more at %s (BIA Technical Note 30)',
    (sizeId) => {
      for (const id of OVERLAPPING) {
        const motif = laidIn(id, sizeId)
        const halfHeader = motif.stretcherModule / motif.headersPerStretcher / 2

        expect(Math.min(...startGaps(motif).flat()), id).toBeGreaterThanOrEqual(
          halfHeader - TOLERANCE_MM,
        )
      }
    },
  )

  it.each(SIZE_IDS)(
    'keeps the half and the third of the two running bonds at %s (BIA Technical Notes 10 and 30)',
    (sizeId) => {
      const half = laidIn(RUNNING, sizeId)
      const third = laidIn(THIRD, sizeId)

      expect(otherThan(startGaps(half).flat(), half.stretcherModule / 2)).toEqual([])
      expect(otherThan(startGaps(third).flat(), third.stretcherModule / 3)).toEqual([])
    },
  )
})

describe('the brick bonds in a brick three headers long', () => {
  const norman = (id: string): BondMotif => laidIn(id, 'norman')

  it('centers the header of Flemish bond on a stretcher (BIA Technical Note 30)', () => {
    const motif = norman(FLEMISH)

    expect(headersOver(motif, 0, 1).map(({ middle }) => middle)).toEqual([true])
    expect(headersOver(motif, 1, 0).map(({ middle }) => middle)).toEqual([true])
    expectCell(motif, 406.4, 135.4)
  })

  // The notes draw English and common bond in bricks two headers long. For three headers the rest
  // follows from allowing no joint over a joint.
  it('centers one English header in three on a joint, none on a middle (BIA Technical Note 30)', () => {
    const motif = norman(ENGLISH)
    const units = unitsOf(motif)
    const headers = headersOver(motif, units.indexOf('header'), units.indexOf('stretcher'))

    expect(headers).toHaveLength(3)
    expect(headers.filter(({ joint }) => joint)).toHaveLength(1)
    expect(headers.filter(({ middle }) => middle)).toEqual([])
  })

  // As above: half a long brick would put a joint of the header course over the joint below it.
  it('moves the stretcher courses of common bond by one header (BIA Technical Note 30)', () => {
    const motif = norman(COMMON)
    const amongStretchers = gapsAmongStretcherCourses(motif)

    expect(amongStretchers).toHaveLength(5)
    expect(otherThan(amongStretchers.flat(), 101.6)).toEqual([])
  })

  it.each([
    { bond: 'running bond', id: RUNNING, gap: 152.4 },
    { bond: 'one-third running bond', id: THIRD, gap: 101.6 },
  ])('starts the courses of $bond $gap mm apart (BIA Technical Notes 10 and 30)', ({ id, gap }) => {
    expect(otherThan(startGaps(norman(id)).flat(), gap)).toEqual([])
  })
})
