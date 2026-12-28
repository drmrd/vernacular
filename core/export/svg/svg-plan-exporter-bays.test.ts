// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWithUpperFloor,
  southBay,
  UPPER_FLOOR_ID,
  HOUSE_FLOOR_ID,
} from '../../bay/bay-house-test-support'
import { createOpening } from '../../model/factories'
import type { Point } from '../../model/types'
import { exported, exportedPlan, number, planToHouse } from './svg-bay-plan-test-support'
import { bareOf, inkedOf, wallPathsOf } from './wall-ink-test-support'

const HEAD_HEIGHT = 2200
const HALF_WALL = 75
const WALL_INK = '#222222'
/** The length of the south wall. */
const SOUTH_MM = 8000

function parsed(svg: string): Document {
  return new DOMParser().parseFromString(svg, 'image/svg+xml')
}

/** Points across the south wall at both ends of each stretch of x. */
function across(stretches: readonly [number, number][]): Point[] {
  return stretches.flat().flatMap((x) => [-74, 0, 74].map((y) => ({ x, y })))
}

/** Expects ink across the wall at the ends of each solid stretch, and none in a clear one. */
function expectStretches(
  svg: string,
  { solid, clear }: { solid: [number, number][]; clear: [number, number][] },
  floorId?: string,
): void {
  expect(bareOf(parsed(svg), across(solid), floorId)).toEqual([])
  expect(inkedOf(parsed(svg), across(clear), floorId)).toEqual([])
}

const WHOLE_SOUTH: [number, number][] = [
  [1, 2800],
  [4000, 5200],
  [6000, SOUTH_MM - 1],
]

function headLines(svg: string): string[] {
  return svg.match(/<polyline [^>]*stroke-dasharray=[^>]*data-node-id="bay:[^>]*>/g) ?? []
}

function pointsOf(shape: string): Point[] {
  const numbers =
    /points="([^"]*)"/
      .exec(shape)?.[1]
      ?.split(/[\s,]+/)
      .map(Number) ?? []
  return Array.from({ length: numbers.length / 2 }, (_, index) => ({
    x: numbers[index * 2] ?? Number.NaN,
    y: numbers[index * 2 + 1] ?? Number.NaN,
  }))
}

/** Every point that the shapes in the group of one node name, in SVG units. */
function groupPoints(svg: string, nodeId: string): Point[] {
  const group = new RegExp(`<g data-node-id="${nodeId}">(.*?)</g>`, 's').exec(svg)?.[1] ?? ''
  const lineEnds = [...group.matchAll(/x1="([^"]*)" y1="([^"]*)" x2="([^"]*)" y2="([^"]*)"/g)]
  return [
    ...(group.match(/<(?:polygon|polyline) [^>]*>/g) ?? []).flatMap(pointsOf),
    ...lineEnds.flatMap(([, x1, y1, x2, y2]) => [
      { x: number(x1), y: number(y1) },
      { x: number(x2), y: number(y2) },
    ]),
  ]
}

describe('SVG export of the host wall of a bay', () => {
  it('leaves out the open stretch, so that the wall has a gap the width of the bay', () => {
    // The sample bay is 2400 wide at 4000 from the start, so it opens the wall from 2800 to 5200.
    // The clear samples stand 200 inside the gap, out of the facets that leave its corners.
    const svg = exportedPlan([southBay()])

    const solid: [number, number][] = [
      [1, 2799],
      [5201, 7999],
    ]
    expectStretches(svg, { solid, clear: [[3000, 5000]] })
  })

  it('leaves out the same stretch of a wall that is drawn from its end to its start', () => {
    // The wall starts at x = 8000, so 2500 from the start is x = 5500, and the bay opens 4300 to 6700.
    const svg = exportedPlan([southBay({ side: 'positive', position: 2500 })], true)

    const solid: [number, number][] = [
      [1, 4299],
      [6701, 7999],
    ]
    expectStretches(svg, { solid, clear: [[4500, 6500]] })
  })

  it('leaves out the stretch where the bay is drawn when it slides back from the end of the wall', () => {
    // 7000 plus half of 2400 passes the end, so the bay stands on 5450 to 7850.
    const svg = exportedPlan([southBay({ position: 7000 })])

    const solid: [number, number][] = [
      [1, 5449],
      [7851, 7999],
    ]
    expectStretches(svg, { solid, clear: [[5650, 7650]] })
  })

  it('keeps the whole wall when a bay is set aside', () => {
    const svg = exportedPlan([southBay({ width: 7800 })])

    expectStretches(svg, { solid: WHOLE_SOUTH, clear: [] })
  })

  it('keeps the whole wall on a floor with no bay', () => {
    const svg = exportedPlan([])

    expectStretches(svg, { solid: WHOLE_SOUTH, clear: [] })
    expect(svg).not.toContain('bay')
  })
})

describe('SVG export of the facets and windows of a bay', () => {
  it('draws each facet as a wall in the wall ink, from corner to corner of the bay', () => {
    // With no window the facet walls are not cut: (2800, 0) to (3400, -600) to (4600, -600) to (5200, 0).
    const svg = exportedPlan([southBay({ facets: [] })])
    const corners = [
      { x: 2800, y: 0 },
      { x: 3400, y: -600 },
      { x: 4600, y: -600 },
      { x: 5200, y: 0 },
    ]
    const middles = [
      { x: 3100, y: -300 },
      { x: 4000, y: -670 },
      { x: 4900, y: -300 },
    ]
    const faces = [
      { x: 4000, y: -680 },
      { x: 4000, y: -520 },
    ]

    expect(bareOf(parsed(svg), [...corners, ...middles])).toEqual([])
    expect(inkedOf(parsed(svg), faces)).toEqual([])
    expect(wallPathsOf(parsed(svg)).map((path) => path.getAttribute('fill'))).toEqual([WALL_INK])
  })

  it('draws a window group for each window of the bay, as it draws a window placed on a wall', () => {
    const svg = exportedPlan([southBay()])

    for (const index of [0, 1, 2]) {
      expect(svg).toContain(`<g data-node-id="opening:bay:bay-1:window:${index}">`)
    }
  })

  it('draws no window group for a facet that has no window', () => {
    const svg = exportedPlan([southBay({ facets: [{}, {}, {}] })])

    expect(svg).not.toContain('data-node-id="opening:bay:')
  })
})

describe('SVG export of the head lines of a bay', () => {
  it('draws two dashed lines across the open stretch, one on each face of the host wall', () => {
    const svg = exportedPlan([southBay({ headHeight: HEAD_HEIGHT })])
    const toHouse = planToHouse(parsed(svg))

    const lines = headLines(svg)

    expect(lines).toHaveLength(2)
    const ends = lines.map((line) => pointsOf(line).map(toHouse))
    const ys = ends.map(([first]) => first?.y ?? Number.NaN).sort((a, b) => a - b)
    expect(ys[0]).toBeCloseTo(-HALF_WALL, 3)
    expect(ys[1]).toBeCloseTo(HALF_WALL, 3)
    for (const [first, last] of ends) {
      expect(Math.min(first?.x ?? Number.NaN, last?.x ?? Number.NaN)).toBeCloseTo(2800, 3)
      expect(Math.max(first?.x ?? Number.NaN, last?.x ?? Number.NaN)).toBeCloseTo(5200, 3)
    }
  })

  it('draws no head line for a bay that is open to the ceiling', () => {
    expect(headLines(exportedPlan([southBay()]))).toEqual([])
  })

  it('draws one dashed mark along the wall for a bay that is set aside', () => {
    const svg = exportedPlan([southBay({ width: 7800, headHeight: HEAD_HEIGHT })])

    expect(headLines(svg)).toHaveLength(1)
  })
})

describe('SVG export of an oriel', () => {
  it('opens the wall of its own story and draws its facets and windows there, not below', () => {
    const oriel = southBay({ hostWallId: 'upper-south', support: 'bracket' })
    const svg = exported(houseWithUpperFloor([oriel]))
    const facetCorners = [
      { x: 3400, y: -600 },
      { x: 4600, y: -600 },
    ]

    const solid: [number, number][] = [
      [1, 2799],
      [5201, 7999],
    ]
    expectStretches(svg, { solid, clear: [[3000, 5000]] }, UPPER_FLOOR_ID)
    expectStretches(svg, { solid: WHOLE_SOUTH, clear: [] }, HOUSE_FLOOR_ID)
    expect(bareOf(parsed(svg), facetCorners, UPPER_FLOOR_ID)).toEqual([])
    expect(inkedOf(parsed(svg), facetCorners, HOUSE_FLOOR_ID)).toEqual([])
    for (const index of [0, 1, 2]) {
      expect(svg).toContain(`<g data-node-id="opening:bay:bay-1:window:${index}">`)
    }
  })
})

describe('SVG export of a garden window beside a bay', () => {
  it('draws the box outside its own window and keeps the gap of each in the wall', () => {
    const gardenWindow = createOpening({
      id: 'garden-1',
      type: 'garden-window',
      hostWallId: 'south',
      position: 1200,
      width: 900,
    })
    const floor = houseFloor([southBay()], { openings: [gardenWindow] })
    const svg = exported(houseProject(floor))

    const solid: [number, number][] = [
      [1, 749],
      [1651, 2799],
      [5201, 7999],
    ]
    const clear: [number, number][] = [
      [751, 1649],
      [3000, 5000],
    ]
    expectStretches(svg, { solid, clear })
    const box = groupPoints(svg, 'opening:garden-1').map(planToHouse(parsed(svg)))
    // The default projection of 350 mm, measured from the outer face of the wall.
    expect(Math.min(...box.map(({ y }) => y))).toBeCloseTo(-HALF_WALL - 350, 3)
  })
})
