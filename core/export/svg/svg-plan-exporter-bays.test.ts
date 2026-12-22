import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  houseWithUpperFloor,
  southBay,
} from '../../bay/bay-house-test-support'
import type { Bay } from '../../model/bay'
import { createOpening } from '../../model/factories'
import type { Point } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'

const HEAD_HEIGHT = 2200
const HALF_WALL = 75
const NORTH_MM = 6000
const WALL_INK = '#222222'

interface Stroke {
  wallId: string
  from: Point
  to: Point
  cap: string
}

function exportedPlan(bays: readonly Bay[], reversedSouth = false): string {
  const walls = reversedSouth
    ? houseWalls().map((wall) =>
        wall.id === 'south' ? houseWall('south', wall.end, wall.start) : wall,
      )
    : houseWalls()
  const project = houseProject(houseFloor(bays, { walls }))
  return new SvgPlanExporter().export(project).content
}

function number(text: string | undefined): number {
  return Number.parseFloat(text ?? 'NaN')
}

/** Every wall stroke of the plan, in the plan millimeters of the SVG. */
function wallStrokes(svg: string): Stroke[] {
  const pattern =
    /<line x1="([^"]*)" y1="([^"]*)" x2="([^"]*)" y2="([^"]*)" stroke="#222222" stroke-width="[^"]*" stroke-linecap="([^"]*)" data-node-id="wall:([^"]*)"\/>/g
  return [...svg.matchAll(pattern)].map((match) => ({
    wallId: match[6] ?? '',
    from: { x: number(match[1]), y: number(match[2]) },
    to: { x: number(match[3]), y: number(match[4]) },
    cap: match[5] ?? '',
  }))
}

/**
 * Where the plan millimeters of the house are in the SVG. The west wall runs along x = 0 and the
 * north wall along y = 6000, and neither is touched by a bay on the south wall, so their strokes
 * give the x of the west edge and the y of the north edge, and y runs the other way in an SVG.
 */
function planToHouse(svg: string): (point: Point) => Point {
  const strokes = wallStrokes(svg)
  const west = strokes.find((stroke) => stroke.wallId.endsWith('west'))
  const north = strokes.find((stroke) => stroke.wallId.endsWith('north'))
  const originX = west?.from.x ?? Number.NaN
  const northY = north?.from.y ?? Number.NaN
  return (point) => ({ x: point.x - originX, y: NORTH_MM - (point.y - northY) })
}

/** The strokes of one wall as the stretches of x that they cover in the house, lowest first. */
function stretchesOf(svg: string, wallId: string): { from: number; to: number; cap: string }[] {
  const toHouse = planToHouse(svg)
  return wallStrokes(svg)
    .filter((stroke) => stroke.wallId === wallId)
    .map(({ from, to, cap }) => {
      const xs = [toHouse(from).x, toHouse(to).x].sort((a, b) => a - b)
      return { from: xs[0] ?? Number.NaN, to: xs[1] ?? Number.NaN, cap }
    })
    .sort((a, b) => a.from - b.from)
}

function expectStretches(
  actual: { from: number; to: number; cap: string }[],
  expected: { from: number; to: number; cap: string }[],
): void {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((stretch, index) => {
    expect(stretch.from).toBeCloseTo(expected[index]?.from ?? Number.NaN, 3)
    expect(stretch.to).toBeCloseTo(expected[index]?.to ?? Number.NaN, 3)
    expect(stretch.cap).toBe(expected[index]?.cap)
  })
}

function expectSamePoint(actual: Point, expected: Point | undefined): void {
  expect(actual.x).toBeCloseTo(expected?.x ?? Number.NaN, 3)
  expect(actual.y).toBeCloseTo(expected?.y ?? Number.NaN, 3)
}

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
  it('leaves out the open stretch, so that the wall is two strokes with a gap the width of the bay', () => {
    // The sample bay is 2400 wide at 4000 from the start, so it opens the wall from 2800 to 5200.
    const svg = exportedPlan([southBay()])

    expectStretches(stretchesOf(svg, 'south'), [
      { from: 0, to: 2800, cap: 'butt' },
      { from: 5200, to: 8000, cap: 'butt' },
    ])
  })

  it('leaves out the same stretch of a wall that is drawn from its end to its start', () => {
    // The wall starts at x = 8000, so 2500 from the start is x = 5500, and the bay opens 4300 to 6700.
    const svg = exportedPlan([southBay({ side: 'positive', position: 2500 })], true)

    expectStretches(stretchesOf(svg, 'south'), [
      { from: 0, to: 4300, cap: 'butt' },
      { from: 6700, to: 8000, cap: 'butt' },
    ])
  })

  it('leaves out the stretch where the bay is drawn when it slides back from the end of the wall', () => {
    // 7000 plus half of 2400 passes the end, so the bay stands on 5450 to 7850.
    const svg = exportedPlan([southBay({ position: 7000 })])

    expectStretches(stretchesOf(svg, 'south'), [
      { from: 0, to: 5450, cap: 'butt' },
      { from: 7850, to: 8000, cap: 'butt' },
    ])
  })

  it('keeps the whole wall, as one stroke, when a bay is set aside', () => {
    const svg = exportedPlan([southBay({ width: 7800 })])

    expectStretches(stretchesOf(svg, 'south'), [{ from: 0, to: 8000, cap: 'round' }])
  })

  it('keeps the whole wall, as one stroke, on a floor with no bay', () => {
    const svg = exportedPlan([])

    expectStretches(stretchesOf(svg, 'south'), [{ from: 0, to: 8000, cap: 'round' }])
    expect(svg).not.toContain('bay')
  })
})

describe('SVG export of the facets and windows of a bay', () => {
  it('draws each facet as a wall stroke in the wall ink, from corner to corner of the bay', () => {
    // With no window the facet walls are not cut: (2800, 0) to (3400, -600) to (4600, -600) to (5200, 0).
    const svg = exportedPlan([southBay({ facets: [] })])
    const toHouse = planToHouse(svg)

    const facets = wallStrokes(svg).filter((stroke) => stroke.wallId.startsWith('bay:bay-1:facet:'))

    expect(facets.map(({ wallId }) => wallId).sort()).toEqual([
      'bay:bay-1:facet:0',
      'bay:bay-1:facet:1',
      'bay:bay-1:facet:2',
    ])
    const corners = [
      [
        { x: 2800, y: 0 },
        { x: 3400, y: -600 },
      ],
      [
        { x: 3400, y: -600 },
        { x: 4600, y: -600 },
      ],
      [
        { x: 4600, y: -600 },
        { x: 5200, y: 0 },
      ],
    ]
    const sorted = facets.sort((a, b) => a.wallId.localeCompare(b.wallId))
    sorted.forEach((facet, index) => {
      expectSamePoint(toHouse(facet.from), corners[index]?.[0])
      expectSamePoint(toHouse(facet.to), corners[index]?.[1])
    })
    expect(sorted.map(({ cap }) => cap)).toEqual(['round', 'round', 'round'])
    expect(svg).toContain(`stroke="${WALL_INK}"`)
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
    const toHouse = planToHouse(svg)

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
    const svg = new SvgPlanExporter().export(houseWithUpperFloor([oriel])).content

    expectStretches(stretchesOf(svg, 'upper-south'), [
      { from: 0, to: 2800, cap: 'butt' },
      { from: 5200, to: 8000, cap: 'butt' },
    ])
    expectStretches(stretchesOf(svg, 'south'), [{ from: 0, to: 8000, cap: 'round' }])
    for (const index of [0, 1, 2]) {
      expect(stretchesOf(svg, `bay:bay-1:facet:${index}`)).not.toEqual([])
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
    const svg = new SvgPlanExporter().export(houseProject(floor)).content

    expectStretches(stretchesOf(svg, 'south'), [
      { from: 0, to: 750, cap: 'butt' },
      { from: 1650, to: 2800, cap: 'butt' },
      { from: 5200, to: 8000, cap: 'butt' },
    ])
    const box = groupPoints(svg, 'opening:garden-1').map(planToHouse(svg))
    // The default projection of 350 mm, measured from the outer face of the wall.
    expect(Math.min(...box.map(({ y }) => y))).toBeCloseTo(-HALF_WALL - 350, 3)
  })
})
