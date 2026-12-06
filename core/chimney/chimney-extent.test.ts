import { describe, expect, it } from 'vitest'
import { createChimney, createFloor } from '../model/factories'
import type { Chimney, Floor, Point } from '../model/types'
import { chimneyExtent, NO_ROOF_OVER, type RoofHeightQuery } from './chimney-extent'
import { chimneyFootprintCorners } from './chimney-footprint'

const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const BASEMENT = 'floor-basement'
const CEILING = 2700
const UPPER_ELEVATION = 3000
const BASEMENT_ELEVATION = -2600
const QUARTER_TURN = Math.PI / 2

function twoFloors(): Floor[] {
  return [
    createFloor('Ground', { id: GROUND, elevation: 0, defaultCeilingHeight: CEILING }),
    createFloor('Upper', { id: UPPER, elevation: UPPER_ELEVATION, defaultCeilingHeight: CEILING }),
  ]
}

function stackOn(baseFloorId: string, overrides: Partial<Chimney> = {}): Chimney {
  return {
    ...createChimney({
      id: 'stack',
      position: { x: 1000, y: 1000 },
      width: 600,
      depth: 400,
      baseFloorId,
      heightAboveRoof: 914,
    }),
    ...overrides,
  }
}

function roofAt(heights: Map<string, number>): RoofHeightQuery {
  return (point) => heights.get(`${point.x},${point.y}`)
}

function key(point: Point): string {
  return `${point.x},${point.y}`
}

describe('chimneyFootprintCorners', () => {
  it('lists the corners counterclockwise from the local back-left corner, rotated about the center', () => {
    const stack = stackOn(GROUND, { rotation: QUARTER_TURN })

    const corners = chimneyFootprintCorners(stack)

    const expected = [
      { x: 1200, y: 700 },
      { x: 1200, y: 1300 },
      { x: 800, y: 1300 },
      { x: 800, y: 700 },
    ]
    corners.forEach((corner, index) => {
      const want = expected[index]
      expect(want).toBeDefined()
      expect(corner.x).toBeCloseTo(want?.x ?? Number.NaN, 6)
      expect(corner.y).toBeCloseTo(want?.y ?? Number.NaN, 6)
    })
  })
})

describe('chimneyExtent top', () => {
  it('rises the set height above the highest wall top when no roof is over the stack', () => {
    const extent = chimneyExtent(stackOn(GROUND), {
      floors: twoFloors(),
      gradeElevation: 0,
      roofHeightAt: NO_ROOF_OVER,
    })

    expect(extent.topWorld).toBe(UPPER_ELEVATION + CEILING + 914)
    expect(extent.roofOver).toBe(false)
  })

  it('rises the set height above the highest roof sample over the stack', () => {
    const stack = stackOn(GROUND)
    const heights = new Map<string, number>([[key(stack.position), 6200]])
    chimneyFootprintCorners(stack).forEach((corner, index) =>
      heights.set(key(corner), index % 2 === 0 ? 6000 : 5800),
    )

    const extent = chimneyExtent(stack, {
      floors: twoFloors(),
      gradeElevation: 0,
      roofHeightAt: roofAt(heights),
    })

    expect(extent.topWorld).toBe(6200 + 914)
    expect(extent.roofOver).toBe(true)
  })

  it('counts a stack as under a roof when only two corners have a roof over them', () => {
    const stack = stackOn(GROUND)
    const [first, second] = chimneyFootprintCorners(stack)
    const heights = new Map<string, number>([
      [key(first), 5900],
      [key(second), 6100],
    ])

    const extent = chimneyExtent(stack, {
      floors: twoFloors(),
      gradeElevation: 0,
      roofHeightAt: roofAt(heights),
    })

    expect(extent.topWorld).toBe(6100 + 914)
    expect(extent.roofOver).toBe(true)
  })

  it('samples the roof at the four corners and the center and nowhere else', () => {
    const stack = stackOn(GROUND)
    const sampled: Point[] = []

    chimneyExtent(stack, {
      floors: twoFloors(),
      gradeElevation: 0,
      roofHeightAt: (point) => {
        sampled.push(point)
        return undefined
      },
    })

    const wanted = [...chimneyFootprintCorners(stack), stack.position].map(key).sort()
    expect(sampled.map(key).sort()).toEqual(wanted)
  })

  it('ends at the bottom rather than below it when the roof is lower than the base floor', () => {
    const stack = stackOn(UPPER, { heightAboveRoof: 0 })

    const extent = chimneyExtent(stack, {
      floors: twoFloors(),
      gradeElevation: 0,
      roofHeightAt: () => 100,
    })

    expect(extent.bottomWorld).toBe(UPPER_ELEVATION)
    expect(extent.topWorld).toBe(UPPER_ELEVATION)
  })
})

describe('chimneyExtent bottom', () => {
  it('starts at grade when grade is below the base floor', () => {
    const extent = chimneyExtent(stackOn(GROUND), {
      floors: twoFloors(),
      gradeElevation: -450,
      roofHeightAt: NO_ROOF_OVER,
    })

    expect(extent.bottomWorld).toBe(-450)
  })

  it('starts at the base floor when that floor is below grade', () => {
    const floors = [
      createFloor('Basement', {
        id: BASEMENT,
        elevation: BASEMENT_ELEVATION,
        defaultCeilingHeight: CEILING,
      }),
      ...twoFloors(),
    ]

    const extent = chimneyExtent(stackOn(BASEMENT), {
      floors,
      gradeElevation: 0,
      roofHeightAt: NO_ROOF_OVER,
    })

    expect(extent.bottomWorld).toBe(BASEMENT_ELEVATION)
  })

  it('starts at the base floor when that floor is above grade', () => {
    const extent = chimneyExtent(stackOn(UPPER), {
      floors: twoFloors(),
      gradeElevation: 0,
      roofHeightAt: NO_ROOF_OVER,
    })

    expect(extent.bottomWorld).toBe(UPPER_ELEVATION)
  })
})
