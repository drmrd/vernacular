// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Point, Project, Wall } from '../../model/types'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { SvgPlanExporter } from './svg-plan-exporter'
import { ringsOfPathData } from './svg-room-cut-test-support'
import { planContentBounds } from './svg-view'
import { bareOf, inkedOf, wallPathsOf, withPlanOrigin } from './wall-ink-test-support'

const ORIGIN: Point = { x: 0, y: 0 }
/** The far end of a 5000 mm wall on a 3-4-5 slope, so both coordinates of its axis count. */
const SLOPE_END: Point = { x: 3000, y: 4000 }
const BASE_END: Point = { x: 3000, y: 0 }

function wallBetween(id: string, start: Point, end: Point): Wall {
  return createWall(start, end, { id })
}

function slopeWall(): Wall {
  return wallBetween('slope', ORIGIN, SLOPE_END)
}

function doorAt(id: string, hostWallId: string, position: number): Opening {
  const door = createOpening({ type: 'single-swing-door', hostWallId, position, id })
  return { ...door, width: 800 }
}

function houseWith(walls: Wall[], openings: Opening[] = []): Project {
  const house = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const floor = createFloor('Ground', { id: 'ground', walls })
  return { ...house, floors: [{ ...floor, openings }] }
}

function exportedSvg(walls: Wall[], openings: Opening[] = []): string {
  return new SvgPlanExporter().export(houseWith(walls, openings)).content
}

/** The `x1`, `y1`, `x2`, and `y2` attributes for four numbers written in that order. */
function ends(coordinates: string): string {
  const [x1, y1, x2, y2] = coordinates.split(' ')
  return `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`
}

function jambs(openingId: string, first: string, second: string): string {
  const caps = [first, second].map(
    (cap) => `<line ${ends(cap)} stroke="#222222" stroke-width="20"/>`,
  )
  return `<g data-node-id="opening:${openingId}">${caps.join('')}</g>`
}

interface ExpectedPlan {
  size: string
  openings?: string[]
}

/** The whole file, byte for byte, for a plan with no room and no dimension, without wall paths. */
function svgFile({ size, openings = [] }: ExpectedPlan): string {
  const [width, height] = size.split(' ')
  const layer = (name: string, content: string[] = []): string =>
    `<g data-layer="${name}">${content.join('')}</g>`
  return [
    '<?xml version="1.0" encoding="UTF-8"?>\n',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}" width="${width}" height="${height}"><g>`,
    layer('rooms'),
    layer('walls'),
    layer('openings', openings),
    layer('room-labels'),
    layer('dimensions'),
    '</g></svg>',
  ].join('')
}

/** The exported file with the wall paths taken out; their rings are read by their ink. */
function exportedAroundWalls(walls: Wall[], openings: Opening[] = []): string {
  return exportedSvg(walls, openings).replace(/<path\b[^>]*?(\/>|><\/path>)/g, '')
}

function parsed(content: string): Document {
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

/** The export to read ink from: it carries a mark at the plan origin. */
function markedPlan(walls: Wall[], openings: Opening[] = []): Document {
  const project = withPlanOrigin(houseWith(walls, openings))
  return parsed(new SvgPlanExporter().export(project).content)
}

function wallRingCount(walls: Wall[], openings: Opening[] = []): number {
  const paths = wallPathsOf(parsed(exportedSvg(walls, openings)))
  return paths.flatMap((path) => ringsOfPathData(path.getAttribute('d') ?? '')).length
}

/** The point `distance` along the line from `start` to `end`, and `off` to its left. */
function pointOn([start, end]: [Point, Point], distance: number, off: number): Point {
  const length = Math.hypot(end.x - start.x, end.y - start.y)
  const along = { x: (end.x - start.x) / length, y: (end.y - start.y) / length }
  return {
    x: start.x + along.x * distance - along.y * off,
    y: start.y + along.y * distance + along.x * off,
  }
}

/** Points 1 mm inside the four corners of a stretch of a 114 mm wall from `start` to `end`. */
function cornersInside([start, end]: [Point, Point], [from, to]: [number, number]): Point[] {
  return [from + 1, to - 1].flatMap((distance) =>
    [-56, 56].map((off) => pointOn([start, end], distance, off)),
  )
}

const SLOPE: [Point, Point] = [ORIGIN, SLOPE_END]

/** Expects ink up to the corners of each solid stretch of the slope, and none in a clear one. */
function expectSlopeInk(
  plan: Document,
  { solid, clear }: { solid: [number, number][]; clear: [number, number][] },
): void {
  expect(
    bareOf(
      plan,
      solid.flatMap((stretch) => cornersInside(SLOPE, stretch)),
    ),
  ).toEqual([])
  expect(
    inkedOf(
      plan,
      clear.flatMap((stretch) => cornersInside(SLOPE, stretch)),
    ),
  ).toEqual([])
}

describe('SVG export output for walls without openings', () => {
  it('writes only the margin for a floor with no walls', () => {
    expect(planContentBounds(deriveSceneGraph(houseWith([])), [])).toBeNull()
    expect(exportedSvg([])).toBe(svgFile({ size: '200 200' }))
  })

  it('bounds the content by both ends of every wall, whichever way each runs', () => {
    const low: [Point, Point] = [
      { x: 5000, y: -700 },
      { x: -900, y: -200 },
    ]
    const walls = [wallBetween('slope', SLOPE_END, ORIGIN), wallBetween('low', ...low)]

    const svg = parsed(exportedSvg(walls)).documentElement

    expect(Number(svg.getAttribute('width'))).toBeCloseTo(6109.63, 1)
    expect(Number(svg.getAttribute('height'))).toBeCloseTo(4991, 1)
    const corners = [...cornersInside(SLOPE, [0, 5000]), ...cornersInside(low, [0, 5921.1])]
    expect(bareOf(markedPlan(walls), corners)).toEqual([])
  })

  it('writes one wall shape from end to end, square at both, for a wall with no opening', () => {
    expect(exportedAroundWalls([slopeWall()])).toBe(svgFile({ size: '3291.2 4268.4' }))
    const plan = markedPlan([slopeWall()])
    expectSlopeInk(plan, { solid: [[0, 5000]], clear: [] })
    const past = [pointOn(SLOPE, -1, 0), pointOn(SLOPE, 5001, 0)]
    expect(inkedOf(plan, past)).toEqual([])
  })

  it('writes no shape for a wall of no length', () => {
    const walls = [wallBetween('dot', SLOPE_END, SLOPE_END), wallBetween('base', ORIGIN, BASE_END)]

    expect(wallRingCount(walls)).toBe(1)
    expect(inkedOf(markedPlan(walls), [SLOPE_END])).toEqual([])
    expect(bareOf(markedPlan(walls), cornersInside([ORIGIN, BASE_END], [0, 3000]))).toEqual([])
  })
})

describe('SVG export output for walls cut by openings', () => {
  it('breaks a sloped wall at both jambs of an opening and leaves its neighbor whole', () => {
    const walls = [slopeWall(), wallBetween('base', ORIGIN, BASE_END)]
    const openings = [doorAt('door', 'slope', 2000)]

    expect(exportedAroundWalls(walls, openings)).toBe(
      svgFile({
        size: '3359.6 4291.2',
        openings: [jambs('door', '1219.6 2888.4 1128.4 2820', '1699.6 2248.4 1608.4 2180')],
      }),
    )
    const plan = markedPlan(walls, openings)
    const solid: [number, number][] = [
      [0, 1600],
      [2400, 5000],
    ]
    expectSlopeInk(plan, { solid, clear: [[1600, 2400]] })
    expect(bareOf(plan, cornersInside([ORIGIN, BASE_END], [0, 3000]))).toEqual([])
  })

  it('breaks a wall that runs backward at the jambs measured from its own start', () => {
    const walls = [wallBetween('slope', SLOPE_END, ORIGIN)]
    const openings = [doorAt('door', 'slope', 1500)]

    expect(exportedAroundWalls(walls, openings)).toBe(
      svgFile({
        size: '3291.2 4268.4',
        openings: [jambs('door', '2440 980 2531.2 1048.4', '1960 1620 2051.2 1688.4')],
      }),
    )
    const solid: [number, number][] = [
      [0, 3100],
      [3900, 5000],
    ]
    expectSlopeInk(markedPlan(walls, openings), { solid, clear: [[3100, 3900]] })
  })

  it('breaks a wall in three for two openings listed out of order', () => {
    const openings = [doorAt('far', 'slope', 3750), doorAt('near', 'slope', 1250)]

    expect(exportedAroundWalls([slopeWall()], openings)).toBe(
      svgFile({
        size: '3291.2 4268.4',
        openings: [
          jambs('far', '2201.2 1488.4 2110 1420', '2681.2 848.4 2590 780'),
          jambs('near', '701.2 3488.4 610 3420', '1181.2 2848.4 1090 2780'),
        ],
      }),
    )
    const solid: [number, number][] = [
      [0, 850],
      [1650, 3350],
      [4150, 5000],
    ]
    const clear: [number, number][] = [
      [850, 1650],
      [3350, 4150],
    ]
    expectSlopeInk(markedPlan([slopeWall()], openings), { solid, clear })
  })

  it('inks only past an opening that is flush with the start of its wall', () => {
    const openings = [doorAt('door', 'slope', 400)]

    expect(exportedAroundWalls([slopeWall()], openings)).toBe(
      svgFile({
        size: '3291.2 4268.4',
        openings: [jambs('door', '191.2 4168.4 100 4100', '671.2 3528.4 580 3460')],
      }),
    )
    const plan = markedPlan([slopeWall()], openings)
    expectSlopeInk(plan, { solid: [[800, 5000]], clear: [[0, 800]] })
  })

  it('inks only up to an opening that is flush with the end of its wall', () => {
    const openings = [doorAt('door', 'slope', 4600)]

    expect(exportedAroundWalls([slopeWall()], openings)).toBe(
      svgFile({
        size: '3291.2 4268.4',
        openings: [jambs('door', '2711.2 808.4 2620 740', '3191.2 168.4 3100 100')],
      }),
    )
    const plan = markedPlan([slopeWall()], openings)
    expectSlopeInk(plan, { solid: [[0, 4200]], clear: [[4200, 5000]] })
  })

  it('writes no wall ring for a wall that an opening spans from end to end', () => {
    const openings = [{ ...doorAt('door', 'slope', 2500), width: 5000 }]

    expect(exportedAroundWalls([slopeWall()], openings)).toBe(
      svgFile({
        size: '3291.2 4268.4',
        openings: [jambs('door', '191.2 4168.4 100 4100', '3191.2 168.4 3100 100')],
      }),
    )
    expect(wallRingCount([slopeWall()], openings)).toBe(0)
  })

  it('writes coinciding jamb caps and no shape for an opening in a wall of no length', () => {
    const walls = [wallBetween('dot', SLOPE_END, SLOPE_END), wallBetween('base', ORIGIN, BASE_END)]
    const openings = [doorAt('door', 'dot', 0)]

    const caps = parsed(exportedSvg(walls, openings)).querySelectorAll(
      '[data-node-id="opening:door"] line',
    )

    expect(caps).toHaveLength(2)
    expect(caps[0]?.outerHTML).toBe(caps[1]?.outerHTML)
    expect(wallRingCount(walls, openings)).toBe(1)
  })
})
