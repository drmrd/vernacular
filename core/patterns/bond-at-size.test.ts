import { describe, expect, it } from 'vitest'
// Imports through the core barrel on purpose, to pin the public exports.
import {
  bondAtSize,
  builtinBrickSizes,
  getEntry,
  type BondCourse,
  type BrickSize,
  type LaidBrick,
} from '../index'
import type { BondMotif } from './bond-raster'

const COURSES: readonly BondCourse[] = [
  { units: ['stretcher', 'header'], shift: [] },
  { units: ['stretcher', 'header'], shift: ['half-stretcher', 'half-header'] },
]

/** A bond in numbers that no listed size gives. */
const otherBond = (): BondMotif => ({
  kind: 'bond',
  stretcherModule: 400,
  headersPerStretcher: 5,
  courseHeight: 100,
  jointWidth: 10,
  courses: COURSES,
})

function listed(id: string): LaidBrick {
  const size = getEntry(builtinBrickSizes, id)
  if (!size) throw new Error(`brick size ${id} is not listed`)
  return size
}

const laid = (id: string, [module, headers]: [number, number], [joint, course]: number[]) => ({
  id,
  module,
  headers,
  joint,
  course,
})

describe('bondAtSize', () => {
  it.each([
    laid('modular', [203.2, 2], [9.5, 67.7]),
    laid('us-standard', [212.7, 2], [9.5, 67.7]),
    laid('norman', [304.8, 3], [9.5, 67.7]),
    laid('roman', [304.8, 3], [9.5, 50.8]),
    laid('roman-1889', [311.2, 3], [6.4, 44.5]),
    laid('us-handmade-1700s', [241.3, 2], [12.7, 76.2]),
  ])(
    'lays a bond in $id: a module of $module mm and $headers headers to a stretcher',
    ({ id, module, headers, joint, course }) => {
      const motif = bondAtSize(otherBond(), listed(id))

      expect(motif.kind).toBe('bond')
      expect(motif.stretcherModule).toBeCloseTo(module, 6)
      expect(motif.headersPerStretcher).toBe(headers)
      expect(motif.jointWidth).toBe(joint)
      expect(motif.courseHeight).toBe(course)
    },
  )

  it('keeps the courses of the bond and leaves the given motif as it was', () => {
    const given = otherBond()

    const motif = bondAtSize(given, listed('norman'))

    expect(motif.courses).toBe(given.courses)
    expect(given).toEqual(otherBond())
  })

  // 240 and 247 mm come out otherwise if the joint is left out of the brick, its header, or both.
  it.each([
    [60, 2],
    [240, 2],
    [247, 3],
    [396.9, 4],
    [20000, 8],
  ])('gives a brick %s mm long %s headers to a stretcher, from 2 to 8', (length, headers) => {
    const brick: BrickSize = { length, width: 92.1, joint: 9.5 }

    expect(bondAtSize(otherBond(), { brick, courseHeight: 67.7 }).headersPerStretcher).toBe(headers)
  })
})
