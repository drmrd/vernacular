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
      min: { x: -957, y: -757 },
      max: { x: 5057, y: 4057 },
    })
    expect(exportedSvg(walls)).toBe(
      svgFile({
        size: '6214 5014',
        walls: [
          stroke('slope', '4057 157 1057 4157', 'round'),
          stroke('low', '6057 4857 157 4357', 'round'),
        ],
      }),
    )
  })

  it('writes one round-capped stroke from start to end for a wall with no opening', () => {
    expect(exportedSvg([slopeWall()])).toBe(
      svgFile({ size: '3314 4314', walls: [stroke('slope', '157 4157 3157 157', 'round')] }),
    )
  })

  it('writes no stroke for a wall of no length', () => {
    const walls = [wallBetween('dot', SLOPE_END, SLOPE_END), wallBetween('base', ORIGIN, BASE_END)]

    expect(exportedSvg(walls)).toBe(
      svgFile({ size: '3314 4314', walls: [stroke('base', '157 4157 3157 4157', 'round')] }),
    )
  })
})

describe('SVG export output for walls cut by openings', () => {
  it('breaks a sloped wall at both jambs of an opening and leaves its neighbor whole', () => {
    const walls = [slopeWall(), wallBetween('base', ORIGIN, BASE_END)]

    expect(exportedSvg(walls, [doorAt('door', 'slope', 2000)])).toBe(
      svgFile({
        size: '3314 4314',
        walls: [
          stroke('slope', '157 4157 1117 2877', 'butt'),
          disc('slope', '157 4157'),
          stroke('slope', '1597 2237 3157 157', 'butt'),
          disc('slope', '3157 157'),
          stroke('base', '157 4157 3157 4157', 'round'),
        ],
        openings: [jambs('door', '1162.6 2911.2 1071.4 2842.8', '1642.6 2271.2 1551.4 2202.8')],
      }),
    )
  })

  it('breaks a wall that runs backward at the jambs measured from its own start', () => {
    const walls = [wallBetween('slope', SLOPE_END, ORIGIN)]

    expect(exportedSvg(walls, [doorAt('door', 'slope', 1500)])).toBe(
      svgFile({
        size: '3314 4314',
        walls: [
          stroke('slope', '3157 157 2497 1037', 'butt'),
          disc('slope', '3157 157'),
          stroke('slope', '2017 1677 157 4157', 'butt'),
          disc('slope', '157 4157'),
        ],
        openings: [jambs('door', '2451.4 1002.8 2542.6 1071.2', '1971.4 1642.8 2062.6 1711.2')],
      }),
    )
  })

  it('writes three strokes for a wall with two openings listed out of order', () => {
    const openings = [doorAt('far', 'slope', 3750), doorAt('near', 'slope', 1250)]

    expect(exportedSvg([slopeWall()], openings)).toBe(
      svgFile({
        size: '3314 4314',
        walls: [
          stroke('slope', '157 4157 667 3477', 'butt'),
          disc('slope', '157 4157'),
          stroke('slope', '1147 2837 2167 1477', 'butt'),
          stroke('slope', '2647 837 3157 157', 'butt'),
          disc('slope', '3157 157'),
        ],
        openings: [
          jambs('far', '2212.6 1511.2 2121.4 1442.8', '2692.6 871.2 2601.4 802.8'),
          jambs('near', '712.6 3511.2 621.4 3442.8', '1192.6 2871.2 1101.4 2802.8'),
        ],
      }),
    )
  })

  it('writes one square-capped stroke for a wall with an opening flush with its start', () => {
    expect(exportedSvg([slopeWall()], [doorAt('door', 'slope', 400)])).toBe(
      svgFile({
        size: '3314 4314',
        walls: [stroke('slope', '637 3517 3157 157', 'butt'), disc('slope', '3157 157')],
        openings: [jambs('door', '202.6 4191.2 111.4 4122.8', '682.6 3551.2 591.4 3482.8')],
      }),
    )
  })

  it('writes one square-capped stroke for a wall with an opening flush with its end', () => {
    expect(exportedSvg([slopeWall()], [doorAt('door', 'slope', 4600)])).toBe(
      svgFile({
        size: '3314 4314',
        walls: [stroke('slope', '157 4157 2677 797', 'butt'), disc('slope', '157 4157')],
        openings: [jambs('door', '2722.6 831.2 2631.4 762.8', '3202.6 191.2 3111.4 122.8')],
      }),
    )
  })

  it('writes no stroke for a wall that an opening spans from end to end', () => {
    const door = { ...doorAt('door', 'slope', 2500), width: 5000 }

    expect(exportedSvg([slopeWall()], [door])).toBe(
      svgFile({
        size: '3314 4314',
        openings: [jambs('door', '202.6 4191.2 111.4 4122.8', '3202.6 191.2 3111.4 122.8')],
      }),
    )
  })

  it('writes coinciding jamb caps and no stroke for an opening in a wall of no length', () => {
    const walls = [wallBetween('dot', SLOPE_END, SLOPE_END), wallBetween('base', ORIGIN, BASE_END)]
    const cap = '3157 214 3157 100'

    expect(exportedSvg(walls, [doorAt('door', 'dot', 0)])).toBe(
      svgFile({
        size: '3314 4314',
        walls: [stroke('base', '157 4157 3157 4157', 'round')],
        openings: [jambs('door', cap, cap)],
      }),
    )
  })
})
