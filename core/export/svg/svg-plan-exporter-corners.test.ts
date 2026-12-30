// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { effectiveWallThickness } from '../../'
import { houseFloor, houseProject, southBay } from '../../bay/bay-house-test-support'
import { createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Point, Project, Wall } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'
import { bareOf, inkedOf, withPlanOrigin } from './wall-ink-test-support'

const SIDE_MM = 4000
const SOUTH_WEST: Point = { x: 0, y: 0 }
const SOUTH_EAST: Point = { x: SIDE_MM, y: 0 }
const NORTH_EAST: Point = { x: SIDE_MM, y: SIDE_MM }
const NORTH_WEST: Point = { x: 0, y: SIDE_MM }
const WINDOW_WIDTH_MM = 800

const at = (x: number, y: number): Point => ({ x, y })

/** Each x of the list at both faces of a south wall of 114 mm and on its centerline. */
const across = (...xs: number[]): Point[] => xs.flatMap((x) => [at(x, -56), at(x, 0), at(x, 56)])

/** 5 mm inside each outer corner of the square house, and 5 mm outside it. */
const INSIDE_CORNERS = [at(-52, -52), at(4052, -52), at(4052, 4052), at(-52, 4052)]
const OUTSIDE_CORNERS = [at(-62, -62), at(4062, -62), at(4062, 4062), at(-62, 4062)]

const southWall = (): Wall => createWall(SOUTH_WEST, SOUTH_EAST, { id: 'south' })

/** The four walls of an invented square house; the west wall ends where the south one starts. */
function squareWalls(south: Wall = southWall()): Wall[] {
  return [
    south,
    createWall(SOUTH_EAST, NORTH_EAST, { id: 'east' }),
    createWall(NORTH_EAST, NORTH_WEST, { id: 'north' }),
    createWall(NORTH_WEST, SOUTH_WEST, { id: 'west' }),
  ]
}

function windowAt(position: number, width = WINDOW_WIDTH_MM): Opening {
  const id = `window-${position}`
  return createOpening({ type: 'double-hung-window', hostWallId: 'south', position, width, id })
}

function planOf(project: Project): Document {
  const { content } = new SvgPlanExporter().export(withPlanOrigin(project))
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function planWith(walls: Wall[], openings: Opening[]): Document {
  return planOf(houseProject({ ...createFloor('Ground', { id: 'ground', walls }), openings }))
}

describe('SVG export of the corners of a wall with an opening', () => {
  it('fills every corner of a house with a window up to its outer faces', () => {
    const document = planWith(squareWalls(), [windowAt(2000)])

    expect(bareOf(document, INSIDE_CORNERS)).toEqual([])
    expect(inkedOf(document, OUTSIDE_CORNERS)).toEqual([])
    expect(inkedOf(document, across(1601, 2000, 2399))).toEqual([])
    expect(bareOf(document, across(1599, 2401))).toEqual([])
  })

  it('ends the ink square at each jamb of a wall with two openings', () => {
    const document = planWith(squareWalls(), [windowAt(1000), windowAt(3000)])

    expect(bareOf(document, INSIDE_CORNERS)).toEqual([])
    expect(inkedOf(document, across(601, 1399, 2601, 3399))).toEqual([])
    expect(bareOf(document, across(599, 1401, 2599, 3401))).toEqual([])
  })

  it('puts no ink in an opening that is flush with an end of its wall', () => {
    const atStart = planWith(squareWalls(), [windowAt(WINDOW_WIDTH_MM / 2)])
    const atEnd = planWith(squareWalls(), [windowAt(SIDE_MM - WINDOW_WIDTH_MM / 2)])

    expect(inkedOf(atStart, across(60, 400, 799))).toEqual([])
    expect(bareOf(atStart, across(801))).toEqual([])
    expect(inkedOf(atEnd, across(3201, 3600, 3940))).toEqual([])
    expect(bareOf(atEnd, across(3199))).toEqual([])
  })

  it('puts no ink along a wall that an opening spans from end to end', () => {
    const document = planWith(squareWalls(), [windowAt(SIDE_MM / 2, SIDE_MM)])

    expect(inkedOf(document, across(60, 2000, 3940))).toEqual([])
    expect(bareOf(document, [at(0, 2000), at(4000, 2000), at(2000, 4000)])).toEqual([])
  })

  it('fills the corner of a masonry wall up to its effective thickness', () => {
    const south = { ...southWall(), constructionProfile: 'solid-masonry-brick' }
    const document = planWith(squareWalls(south), [windowAt(2000)])

    expect(effectiveWallThickness(south)).toBe(231)
    expect(bareOf(document, [at(-52, -110), at(4052, -110)])).toEqual([])
    const outside = [at(-62, -110), at(-52, -120), at(4062, -110), at(4052, -120)]
    expect(inkedOf(document, outside)).toEqual([])
  })

  it('ends a slanted wall square at its two ends', () => {
    const slope = createWall(SOUTH_WEST, { x: 3000, y: 4000 }, { id: 'south' })
    const document = planWith([slope], [windowAt(2500)])
    const along = (distance: number, off: number): Point =>
      at(0.6 * distance - 0.8 * off, 0.8 * distance + 0.6 * off)
    const inside = [along(1, -56), along(1, 56), along(4999, -56), along(4999, 56)]
    const past = [-50, 0, 50].flatMap((off) => [along(-1, off), along(5001, off)])

    expect(bareOf(document, inside)).toEqual([])
    expect(inkedOf(document, past)).toEqual([])
  })

  it('fills the corners of a bay and the ends of the wall that the bay opens', () => {
    const document = planOf(houseProject(houseFloor([southBay()])))
    const facetCorners = [at(2800, 0), at(3400, -600), at(4600, -600), at(5200, 0)]

    expect(bareOf(document, [at(0, 0), at(8000, 0), ...facetCorners])).toEqual([])
    expect(inkedOf(document, [at(3000, 0), at(4000, 0), at(5000, 0)])).toEqual([])
  })
})
