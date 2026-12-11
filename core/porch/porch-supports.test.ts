import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchColumnPositions } from './porch-stations'
import { porchLevels, type PorchContext } from './porch-levels'
import { porchColumns, porchPiers } from './porch-supports'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from './porch-samples-test-support'

const SUPPORT_COUNT = 6
const LEDGER_SUPPORT_COUNT = 4
const WALL_LINE_Y_MM = 2400
const COLUMN_WIDTH_MM = 150
const PIER_WIDTH_MM = 300
const DECK_TOP_MM = -450
const GRADE_MM = -1200
const DECK_BOTTOM_MM = -600
const BEAM_BOTTOM_MM = 2500
const BEAM_BOTTOM_DEFAULT_PLATE_MM = 2238
const TALL_PIER_HEIGHT_MM = 900
const TALL_PIER_TOP_MM = 450
const LOW_WALL_HEIGHT_MM = 800
const LOW_BEAM_BOTTOM_MM = 600
const CLIPPED_PIER_HEIGHT_MM = 1200
const UNCLIPPED_PIER_TOP_MM = 750
const BOUNDARY_PIER_HEIGHT_MM = 1050
const HIGH_GRADE_MM = -100
const SUNK_DECK_DROP_MM = 600
const SUNK_DECK_TOP_MM = -600
const SUNK_PIER_HEIGHT_MM = 400
const SUNK_PIER_TOP_MM = -200

function contextWithWallHeight(defaultCeilingHeight: number): PorchContext {
  return {
    ...SAMPLE_PORCH_CONTEXT,
    floor: { ...SAMPLE_PORCH_CONTEXT.floor, defaultCeilingHeight },
  }
}

function levelsOf(porch: Porch, context: PorchContext = SAMPLE_PORCH_CONTEXT) {
  return porchLevels(porch, context)
}

function withoutPlateHeight(porch: Porch): Porch {
  const copy = { ...porch }
  delete copy.plateHeight
  return copy
}

function withoutKey(porch: Porch, key: 'roof' | 'supports'): Porch {
  const copy = { ...porch }
  delete copy[key]
  return copy
}

function expectSamePoints(actual: Point[], expected: Point[]): void {
  const order = (a: Point, b: Point) => a.x - b.x || a.y - b.y
  const actualSorted = [...actual].sort(order)
  const expectedSorted = [...expected].sort(order)
  expect(actualSorted).toHaveLength(expectedSorted.length)
  expectedSorted.forEach((point, index) => {
    const found = actualSorted.at(index)
    expect(found?.x).toBeCloseTo(point.x, -Math.log10(LENGTH_TOLERANCE_MM))
    expect(found?.y).toBeCloseTo(point.y, -Math.log10(LENGTH_TOLERANCE_MM))
  })
}

describe('porchColumns', () => {
  it('stands a square column on each support from the deck up to the beam bottom', () => {
    const porch = samplePorch()
    const columns = porchColumns(porch, levelsOf(porch))

    expect(columns).toHaveLength(SUPPORT_COUNT)
    columns.forEach((column) => {
      expect(column.shape).toBe('square')
      expect(column.width).toBe(COLUMN_WIDTH_MM)
      expect([column.bottom, column.top]).toEqual([DECK_TOP_MM, BEAM_BOTTOM_MM])
    })
    expectSamePoints(
      columns.map((column) => column.position),
      porchColumnPositions(porch),
    )
  })

  it('keeps the same columns when the porch has no roof', () => {
    const porch = withoutKey(samplePorch(), 'roof')

    expect(porchColumns(porch, levelsOf(porch))).toHaveLength(SUPPORT_COUNT)
  })

  it('tops the columns at the floor wall height less the beam when the porch sets no plate', () => {
    const porch = withoutPlateHeight(samplePorch())
    const columns = porchColumns(porch, levelsOf(porch))

    expect(columns.map((column) => column.top)).toEqual(
      Array<number>(SUPPORT_COUNT).fill(BEAM_BOTTOM_DEFAULT_PLATE_MM),
    )
  })

  it('starts the columns on top of the piers when the piers rise above the deck', () => {
    const porch = samplePorch()
    porch.supports = { ...samplePorchSupports(porch), pierHeight: TALL_PIER_HEIGHT_MM }
    const columns = porchColumns(porch, levelsOf(porch))

    expect(columns.map((column) => [column.bottom, column.top])).toEqual(
      Array<number[]>(SUPPORT_COUNT).fill([TALL_PIER_TOP_MM, BEAM_BOTTOM_MM]),
    )
  })

  it('stands on the deck top when the deck is sunk below grade and its raised piers are left out', () => {
    const porch = sunkPorchWithRaisedPiers()
    const atGrade: PorchContext = { ...SAMPLE_PORCH_CONTEXT, gradeElevation: 0 }
    const levels = levelsOf(porch, atGrade)
    const columns = porchColumns(porch, levels)

    expect(porchPiers(porch, levels)).toEqual([])
    expect(columns).toHaveLength(SUPPORT_COUNT)
    columns.forEach((column) => expect(column.bottom).toBe(SUNK_DECK_TOP_MM))
  })

  it('stands on the deck top when the pier top meets the grade exactly and the pier is left out', () => {
    const porch = sunkPorchWithRaisedPiers()
    const atPierTop: PorchContext = { ...SAMPLE_PORCH_CONTEXT, gradeElevation: SUNK_PIER_TOP_MM }
    const levels = levelsOf(porch, atPierTop)
    const columns = porchColumns(porch, levels)

    expect(porchPiers(porch, levels)).toEqual([])
    expect(columns).toHaveLength(SUPPORT_COUNT)
    columns.forEach((column) => expect(column.bottom).toBe(SUNK_DECK_TOP_MM))
  })

  it('leaves the wall line bare when the beam bears on a ledger', () => {
    const porch = samplePorch({ wallTie: 'ledger' })
    const columns = porchColumns(porch, levelsOf(porch))

    expect(columns).toHaveLength(LEDGER_SUPPORT_COUNT)
    columns.forEach((column) => expect(column.position.y).not.toBe(WALL_LINE_Y_MM))
  })

  it('stands none when the porch has no supports, with a roof or without one', () => {
    const withRoof = withoutKey(samplePorch(), 'supports')
    const withoutRoof = withoutKey(withRoof, 'roof')

    expect(porchColumns(withRoof, levelsOf(withRoof))).toEqual([])
    expect(porchColumns(withoutRoof, levelsOf(withoutRoof))).toEqual([])
  })

  it('leaves out every column when a lowered wall puts the pier top above the beam bottom', () => {
    const porch = withoutPlateHeight(samplePorch())
    porch.supports = { ...samplePorchSupports(porch), pierHeight: CLIPPED_PIER_HEIGHT_MM }
    const lowered = contextWithWallHeight(LOW_WALL_HEIGHT_MM)

    expect(porchColumns(porch, levelsOf(porch, lowered))).toEqual([])
  })
})

describe('porchPiers', () => {
  it('stands a pier under each column from below grade up to the underside of the deck', () => {
    const porch = samplePorch()
    const piers = porchPiers(porch, levelsOf(porch))

    expect(piers).toHaveLength(SUPPORT_COUNT)
    piers.forEach((pier) => {
      expect(pier.width).toBe(PIER_WIDTH_MM)
      expect([pier.bottom, pier.top]).toEqual([GRADE_MM, DECK_BOTTOM_MM])
    })
    expectSamePoints(
      piers.map((pier) => pier.position),
      porchColumnPositions(porch),
    )
  })

  it('rises above the deck to the pier height when the porch asks for it', () => {
    const porch = samplePorch()
    porch.supports = { ...samplePorchSupports(porch), pierHeight: TALL_PIER_HEIGHT_MM }
    const piers = porchPiers(porch, levelsOf(porch))

    expect(piers.map((pier) => [pier.bottom, pier.top])).toEqual(
      Array<number[]>(SUPPORT_COUNT).fill([GRADE_MM, TALL_PIER_TOP_MM]),
    )
  })

  it('keeps the same piers when the porch has no roof', () => {
    const porch = withoutKey(samplePorch(), 'roof')

    expect(porchPiers(porch, levelsOf(porch))).toHaveLength(SUPPORT_COUNT)
  })

  it('leaves the wall line bare when the beam bears on a ledger', () => {
    const porch = samplePorch({ wallTie: 'ledger' })
    const piers = porchPiers(porch, levelsOf(porch))

    expect(piers).toHaveLength(LEDGER_SUPPORT_COUNT)
    piers.forEach((pier) => expect(pier.position.y).not.toBe(WALL_LINE_Y_MM))
  })

  it('stands none when the porch has no supports, with a roof or without one', () => {
    const withRoof = withoutKey(samplePorch(), 'supports')
    const withoutRoof = withoutKey(withRoof, 'roof')

    expect(porchPiers(withRoof, levelsOf(withRoof))).toEqual([])
    expect(porchPiers(withoutRoof, levelsOf(withoutRoof))).toEqual([])
  })

  it('stands none when the deck bottom sits below grade, like the apron', () => {
    const porch = { ...samplePorch(), deckDrop: 0 }
    const highGrade: PorchContext = { ...SAMPLE_PORCH_CONTEXT, gradeElevation: HIGH_GRADE_MM }

    expect(porchPiers(porch, levelsOf(porch, highGrade))).toEqual([])
  })

  it('stands none when the pier top meets the grade exactly', () => {
    const porch = samplePorch()
    const atDeckBottom: PorchContext = { ...SAMPLE_PORCH_CONTEXT, gradeElevation: DECK_BOTTOM_MM }

    expect(porchPiers(porch, levelsOf(porch, atDeckBottom))).toEqual([])
  })

  it('is clipped to the beam bottom when a lowered wall puts the pier top above it', () => {
    const porch = withoutPlateHeight(samplePorch())
    porch.supports = { ...samplePorchSupports(porch), pierHeight: CLIPPED_PIER_HEIGHT_MM }
    const lowered = contextWithWallHeight(LOW_WALL_HEIGHT_MM)
    const piers = porchPiers(porch, levelsOf(porch, lowered))

    expect(piers).toHaveLength(SUPPORT_COUNT)
    piers.forEach((pier) => expect([pier.bottom, pier.top]).toEqual([GRADE_MM, LOW_BEAM_BOTTOM_MM]))
  })

  it('is not clipped at the sample wall height, where the columns stand above it', () => {
    const porch = withoutPlateHeight(samplePorch())
    porch.supports = { ...samplePorchSupports(porch), pierHeight: CLIPPED_PIER_HEIGHT_MM }
    const levels = levelsOf(porch)
    const piers = porchPiers(porch, levels)
    const columns = porchColumns(porch, levels)

    expect(piers).toHaveLength(SUPPORT_COUNT)
    expect(columns).toHaveLength(SUPPORT_COUNT)
    piers.forEach((pier) =>
      expect([pier.bottom, pier.top]).toEqual([GRADE_MM, UNCLIPPED_PIER_TOP_MM]),
    )
    columns.forEach((column) =>
      expect([column.bottom, column.top]).toEqual([
        UNCLIPPED_PIER_TOP_MM,
        BEAM_BOTTOM_DEFAULT_PLATE_MM,
      ]),
    )
  })

  it('runs to the beam bottom and leaves no column when the pier top lands exactly on it', () => {
    const porch = withoutPlateHeight(samplePorch())
    porch.supports = { ...samplePorchSupports(porch), pierHeight: BOUNDARY_PIER_HEIGHT_MM }
    const levels = levelsOf(porch, contextWithWallHeight(LOW_WALL_HEIGHT_MM))
    const piers = porchPiers(porch, levels)

    expect(porchColumns(porch, levels)).toEqual([])
    expect(piers).toHaveLength(SUPPORT_COUNT)
    piers.forEach((pier) => expect([pier.bottom, pier.top]).toEqual([GRADE_MM, LOW_BEAM_BOTTOM_MM]))
  })
})

function sunkPorchWithRaisedPiers(): Porch {
  const porch = samplePorch({ deckDrop: SUNK_DECK_DROP_MM })
  porch.supports = { ...samplePorchSupports(porch), pierHeight: SUNK_PIER_HEIGHT_MM }
  return porch
}

function samplePorchSupports(porch: Porch): NonNullable<Porch['supports']> {
  const { supports } = porch
  if (!supports) throw new Error('the sample porch has supports')
  return supports
}
