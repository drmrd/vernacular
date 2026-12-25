import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Point, Project, Wall } from '../../model/types'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { SvgPlanExporter } from './svg-plan-exporter'
import { planContentBounds } from './svg-view'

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

function stroke(wallId: string, coordinates: string, cap: 'round' | 'butt'): string {
  return `<line ${ends(coordinates)} stroke="#222222" stroke-width="114" stroke-linecap="${cap}" data-node-id="wall:${wallId}"/>`
}

/** The disc that fills the corner at an end of a cut wall, with half its 114 mm as the radius. */
function disc(wallId: string, center: string): string {
  const [x, y] = center.split(' ')
  return `<circle cx="${x}" cy="${y}" r="57" fill="#222222" data-node-id="wall:${wallId}"/>`
}

function jambs(openingId: string, first: string, second: string): string {
  const caps = [first, second].map(
    (cap) => `<line ${ends(cap)} stroke="#222222" stroke-width="20"/>`,
  )
  return `<g data-node-id="opening:${openingId}">${caps.join('')}</g>`
}

interface ExpectedPlan {
  size: string
  walls?: string[]
  openings?: string[]
}

/** The whole file, byte for byte, for a plan with no room and no dimension. */
function svgFile({ size, walls = [], openings = [] }: ExpectedPlan): string {
  const [width, height] = size.split(' ')
  const layer = (name: string, content: string[] = []): string =>
    `<g data-layer="${name}">${content.join('')}</g>`
  return [
    '<?xml version="1.0" encoding="UTF-8"?>\n',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size}" width="${width}" height="${height}"><g>`,
    layer('rooms'),
    layer('walls', walls),
    layer('openings', openings),
    layer('room-labels'),
    layer('dimensions'),
    '</g></svg>',
  ].join('')
}

describe('SVG export output for walls without openings', () => {
  it('writes only the margin for a floor with no walls', () => {
    expect(planContentBounds(deriveSceneGraph(houseWith([])), [])).toBeNull()
    expect(exportedSvg([])).toBe(svgFile({ size: '200 200' }))
  })

  it('bounds the content by both ends of every wall, whichever way each runs', () => {
    const walls = [
      wallBetween('slope', SLOPE_END, ORIGIN),
      wallBetween('low', { x: 5000, y: -700 }, { x: -900, y: -200 }),
    ]

    expect(planContentBounds(deriveSceneGraph(houseWith(walls)), [])).toEqual({
      min: { x: -900, y: -700 },
      max: { x: 5000, y: 4000 },
    })
    expect(exportedSvg(walls)).toBe(
      svgFile({
        size: '6100 4900',
        walls: [
          stroke('slope', '4000 100 1000 4100', 'round'),
          stroke('low', '6000 4800 100 4300', 'round'),
        ],
      }),
    )
  })

  it('writes one round-capped stroke from start to end for a wall with no opening', () => {
    expect(exportedSvg([slopeWall()])).toBe(
      svgFile({ size: '3200 4200', walls: [stroke('slope', '100 4100 3100 100', 'round')] }),
    )
  })

  it('writes no stroke for a wall of no length', () => {
    const walls = [wallBetween('dot', SLOPE_END, SLOPE_END), wallBetween('base', ORIGIN, BASE_END)]

    expect(exportedSvg(walls)).toBe(
      svgFile({ size: '3200 4200', walls: [stroke('base', '100 4100 3100 4100', 'round')] }),
    )
  })
})

describe('SVG export output for walls cut by openings', () => {
  it('breaks a sloped wall at both jambs of an opening and leaves its neighbor whole', () => {
    const walls = [slopeWall(), wallBetween('base', ORIGIN, BASE_END)]

    expect(exportedSvg(walls, [doorAt('door', 'slope', 2000)])).toBe(
      svgFile({
        size: '3200 4200',
        walls: [
          stroke('slope', '100 4100 1060 2820', 'butt'),
          disc('slope', '100 4100'),
          stroke('slope', '1540 2180 3100 100', 'butt'),
          disc('slope', '3100 100'),
          stroke('base', '100 4100 3100 4100', 'round'),
        ],
        openings: [jambs('door', '1105.6 2854.2 1014.4 2785.8', '1585.6 2214.2 1494.4 2145.8')],
      }),
    )
  })

  it('breaks a wall that runs backward at the jambs measured from its own start', () => {
    const walls = [wallBetween('slope', SLOPE_END, ORIGIN)]

    expect(exportedSvg(walls, [doorAt('door', 'slope', 1500)])).toBe(
      svgFile({
        size: '3200 4200',
        walls: [
          stroke('slope', '3100 100 2440 980', 'butt'),
          disc('slope', '3100 100'),
          stroke('slope', '1960 1620 100 4100', 'butt'),
          disc('slope', '100 4100'),
        ],
        openings: [jambs('door', '2394.4 945.8 2485.6 1014.2', '1914.4 1585.8 2005.6 1654.2')],
      }),
    )
  })

  it('writes three strokes for a wall with two openings listed out of order', () => {
    const openings = [doorAt('far', 'slope', 3750), doorAt('near', 'slope', 1250)]

    expect(exportedSvg([slopeWall()], openings)).toBe(
      svgFile({
        size: '3200 4200',
        walls: [
          stroke('slope', '100 4100 610 3420', 'butt'),
          disc('slope', '100 4100'),
          stroke('slope', '1090 2780 2110 1420', 'butt'),
          stroke('slope', '2590 780 3100 100', 'butt'),
          disc('slope', '3100 100'),
        ],
        openings: [
          jambs('far', '2155.6 1454.2 2064.4 1385.8', '2635.6 814.2 2544.4 745.8'),
          jambs('near', '655.6 3454.2 564.4 3385.8', '1135.6 2814.2 1044.4 2745.8'),
        ],
      }),
    )
  })

  it('writes one square-capped stroke for a wall with an opening flush with its start', () => {
    expect(exportedSvg([slopeWall()], [doorAt('door', 'slope', 400)])).toBe(
      svgFile({
        size: '3245.6 4234.2',
        walls: [stroke('slope', '625.6 3460 3145.6 100', 'butt'), disc('slope', '3145.6 100')],
        openings: [jambs('door', '191.2 4134.2 100 4065.8', '671.2 3494.2 580 3425.8')],
      }),
    )
  })

  it('writes one square-capped stroke for a wall with an opening flush with its end', () => {
    expect(exportedSvg([slopeWall()], [doorAt('door', 'slope', 4600)])).toBe(
      svgFile({
        size: '3245.6 4234.2',
        walls: [stroke('slope', '100 4134.2 2620 774.2', 'butt'), disc('slope', '100 4134.2')],
        openings: [jambs('door', '2665.6 808.4 2574.4 740', '3145.6 168.4 3054.4 100')],
      }),
    )
  })

  it('writes no stroke for a wall that an opening spans from end to end', () => {
    const door = { ...doorAt('door', 'slope', 2500), width: 5000 }

    expect(exportedSvg([slopeWall()], [door])).toBe(
      svgFile({
        size: '3291.2 4268.4',
        openings: [jambs('door', '191.2 4168.4 100 4100', '3191.2 168.4 3100 100')],
      }),
    )
  })

  it('writes coinciding jamb caps and no stroke for an opening in a wall of no length', () => {
    const walls = [wallBetween('dot', SLOPE_END, SLOPE_END), wallBetween('base', ORIGIN, BASE_END)]
    const cap = '3100 214 3100 100'

    expect(exportedSvg(walls, [doorAt('door', 'dot', 0)])).toBe(
      svgFile({
        size: '3200 4257',
        walls: [stroke('base', '100 4157 3100 4157', 'round')],
        openings: [jambs('door', cap, cap)],
      }),
    )
  })
})
