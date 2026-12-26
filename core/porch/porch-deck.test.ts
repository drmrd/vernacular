import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchAprons, porchArea, porchDeck } from './porch-deck'
import { porchLevels, type PorchContext } from './porch-levels'
import {
  porchWithoutSupports,
  SAMPLE_PORCH_CONTEXT,
  samplePorch,
} from './porch-samples-test-support'
import { porchPiers } from './porch-supports'

const DECK_TOP_MM = -450
const DECK_BOTTOM_MM = -600
const GRADE_MM = -1200
const PLATE_HEIGHT_MM = 2700
const DEFAULT_CEILING_HEIGHT_MM = 2438
const UPPER_FLOOR_ELEVATION_MM = 3000
const UPPER_FLOOR_GRADE_MM = -4200
const HIGH_GRADE_ELEVATION_MM = -100
const GRADE_AT_DECK_BOTTOM_MM = -150
const RAISED_PIER_HEIGHT_MM = 750
const RAISED_PIER_TOP_MM = 300
const SAMPLE_AREA_SQUARE_MM = 14_400_000
const SAMPLE_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 2400 },
  { x: 0, y: 2400 },
]

const context: PorchContext = SAMPLE_PORCH_CONTEXT
const overStory: PorchContext = { ...context, overStory: true }

function withPierHeight(pierHeight: number): Porch {
  const porch = samplePorch()
  return { ...porch, supports: { ...porch.supports!, pierHeight } }
}

function sortedPoints(points: Point[]): Point[] {
  return [...points].sort((a, b) => a.x - b.x || a.y - b.y)
}

function expectSamePoints(actual: Point[], expected: Point[]): void {
  const actualSorted = sortedPoints(actual)
  const expectedSorted = sortedPoints(expected)
  expect(actualSorted).toHaveLength(expectedSorted.length)
  expectedSorted.forEach((point, index) => {
    const actualPoint = actualSorted.at(index)
    expect(actualPoint?.x).toBeCloseTo(point.x, -Math.log10(LENGTH_TOLERANCE_MM))
    expect(actualPoint?.y).toBeCloseTo(point.y, -Math.log10(LENGTH_TOLERANCE_MM))
  })
}

describe('porchLevels', () => {
  it('puts the deck, the grade, and the plate at their heights on the sample', () => {
    expect(porchLevels(samplePorch(), context)).toEqual({
      deckTop: DECK_TOP_MM,
      deckBottom: DECK_BOTTOM_MM,
      grade: GRADE_MM,
      plateHeight: PLATE_HEIGHT_MM,
      base: GRADE_MM,
    })
  })

  it('keeps the plate height of the porch when the porch has no roof', () => {
    const porch = samplePorch()
    delete porch.roof

    expect(porchLevels(porch, context).plateHeight).toBe(PLATE_HEIGHT_MM)
  })

  it('uses the wall height of the floor as the plate when the porch sets none', () => {
    const porch = samplePorch()
    delete porch.plateHeight

    expect(porchLevels(porch, context).plateHeight).toBe(DEFAULT_CEILING_HEIGHT_MM)
  })

  it('measures the grade from the floor it sits above', () => {
    const upperFloor: PorchContext = {
      ...context,
      floor: { ...context.floor, elevation: UPPER_FLOOR_ELEVATION_MM },
    }

    expect(porchLevels(samplePorch(), upperFloor).grade).toBe(UPPER_FLOOR_GRADE_MM)
  })
})

describe('porchDeck', () => {
  it('follows the outline of the porch between its top and its bottom', () => {
    const porch = samplePorch()
    const deck = porchDeck(porch, porchLevels(porch, context))

    expectSamePoints(deck.outline, SAMPLE_CORNERS)
    expect([deck.top, deck.bottom]).toEqual([DECK_TOP_MM, DECK_BOTTOM_MM])
  })
})

describe('the edge of the solid deck', () => {
  it('stands 10 mm behind raised piers on open edges and 10 mm past the wall line', () => {
    const porch = samplePorch()
    const raised = { ...porch, supports: { ...porch.supports!, pierHeight: 750 } }

    expect(porchDeck(raised, porchLevels(raised, context)).edge).toEqual([
      { x: 10, y: 10 },
      { x: 5990, y: 10 },
      { x: 5990, y: 2410 },
      { x: 10, y: 2410 },
    ])
  })
})

describe('the line of an apron', () => {
  const southApronOf = (porch: Porch) =>
    porchAprons(porch, porchLevels(porch, context)).find((apron) => apron.edgeId === 'south')
  const withPierWidth = (pierWidth: number): Porch => {
    const porch = samplePorch()
    return { ...porch, supports: { ...porch.supports!, pierWidth } }
  }

  it('stands 25 mm behind the pier faces and meets the next apron at the corner', () => {
    const south = southApronOf(samplePorch())

    expect([south?.from, south?.to]).toEqual([
      { x: 25, y: 25 },
      { x: 5975, y: 25 },
    ])
  })

  it('runs to the wall where the next edge is attached', () => {
    const porch = samplePorch()
    const east = porchAprons(porch, porchLevels(porch, context)).find(
      (apron) => apron.edgeId === 'east',
    )

    expect([east?.from, east?.to]).toEqual([
      { x: 5975, y: 25 },
      { x: 5975, y: 2400 },
    ])
  })

  it('stands no deeper than the middle of a pier too narrow to hide the setback', () => {
    expect(southApronOf(withPierWidth(20))?.from).toEqual({ x: 10, y: 10 })
  })

  it('stays on the edge of the deck when no piers stand under it', () => {
    const south = southApronOf(porchWithoutSupports())

    expect([south?.from, south?.to]).toEqual([
      { x: 0, y: 0 },
      { x: 6000, y: 0 },
    ])
  })
})

describe('porchAprons', () => {
  it('stands on the open edges only, from the deck bottom down to grade', () => {
    const porch = samplePorch()
    const aprons = porchAprons(porch, porchLevels(porch, context))

    expect(aprons.map((apron) => apron.edgeId).sort()).toEqual(['east', 'south', 'west'])
    aprons.forEach((apron) => {
      expect([apron.top, apron.bottom]).toEqual([DECK_BOTTOM_MM, GRADE_MM])
    })
  })

  it('is absent when the deck bottom is already below grade', () => {
    const porch = { ...samplePorch(), deckDrop: 0 }
    const highGrade: PorchContext = { ...context, gradeElevation: HIGH_GRADE_ELEVATION_MM }

    expect(porchAprons(porch, porchLevels(porch, highGrade))).toEqual([])
  })

  it('is absent when the deck bottom sits exactly at grade', () => {
    const porch = { ...samplePorch(), deckDrop: 0 }
    const gradeAtDeckBottom: PorchContext = { ...context, gradeElevation: GRADE_AT_DECK_BOTTOM_MM }
    const levels = porchLevels(porch, gradeAtDeckBottom)

    expect(levels.deckBottom).toBe(levels.grade)
    expect(porchAprons(porch, levels)).toEqual([])
  })
})

describe('porchArea', () => {
  it('is the plan area of the outline in square millimeters', () => {
    expect(porchArea(samplePorch())).toBeCloseTo(SAMPLE_AREA_SQUARE_MM, 0)
  })
})

describe('the levels and parts of a porch over another story', () => {
  const piersOf = (porch: Porch) =>
    porchPiers(porch, porchLevels(porch, overStory)).map(({ bottom, top }) => [bottom, top])

  it('starts its supports at the deck top and leaves the grade where it is', () => {
    const levels = porchLevels(samplePorch(), overStory)

    expect([levels.base, levels.grade]).toEqual([DECK_TOP_MM, GRADE_MM])
  })

  it('starts its supports at grade when its floor stands over no story', () => {
    expect(porchLevels(samplePorch(), { ...context, overStory: false }).base).toBe(GRADE_MM)
  })

  it('has no apron', () => {
    const porch = samplePorch()

    expect(porchAprons(porch, porchLevels(porch, overStory))).toEqual([])
  })

  it('stands its raised piers on the deck', () => {
    const piers = piersOf(withPierHeight(RAISED_PIER_HEIGHT_MM))

    expect(piers.length).toBeGreaterThan(0)
    expect(piers).toEqual(piers.map(() => [DECK_TOP_MM, RAISED_PIER_TOP_MM]))
  })

  it('has no piers with a pier height of 0', () => {
    expect(piersOf(withPierHeight(0))).toEqual([])
  })

  it('keeps the edge of its deck on the outline under raised piers', () => {
    const porch = withPierHeight(RAISED_PIER_HEIGHT_MM)

    const deck = porchDeck(porch, porchLevels(porch, overStory))

    expect(deck.edge).toEqual(deck.outline)
  })
})
