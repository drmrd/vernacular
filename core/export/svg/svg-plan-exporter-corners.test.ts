// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { effectiveWallThickness } from '../../'
import { houseFloor, houseProject, southBay } from '../../bay/bay-house-test-support'
import { createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Point, Project, Wall } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'

const SIDE_MM = 4000
const SOUTH_WEST: Point = { x: 0, y: 0 }
const SOUTH_EAST: Point = { x: SIDE_MM, y: 0 }
const NORTH_EAST: Point = { x: SIDE_MM, y: SIDE_MM }
const NORTH_WEST: Point = { x: 0, y: SIDE_MM }
const WINDOW_WIDTH_MM = 800
/** Half of the 114 mm of a wall that states no thickness. */
const HALF_DEFAULT_WALL_MM = 57
/** Half of the 150 mm of the walls of the house with a bay. */
const HALF_HOUSE_WALL_MM = 75
const WALL_INK = '#222222'
const BAY_FACETS = [0, 1, 2]
const CUT_WALL = ['line', 'circle', 'line', 'circle']

interface Disc {
  nodeId: string | null
  at: Point
  radius: number
  fill: string | null
}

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
  const { content } = new SvgPlanExporter().export(project)
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function planWith(walls: Wall[], openings: Opening[]): Document {
  return planOf(houseProject({ ...createFloor('Ground', { id: 'ground', walls }), openings }))
}

function inkOf(document: Document, wallId: string): Element[] {
  return [...document.querySelectorAll(`[data-layer="walls"] [data-node-id="wall:${wallId}"]`)]
}

function tagsOf(document: Document, wallId: string): string[] {
  return inkOf(document, wallId).map((element) => element.localName)
}

function capsOf(document: Document, wallId: string): (string | null)[] {
  return inkOf(document, wallId)
    .filter((element) => element.localName === 'line')
    .map((line) => line.getAttribute('stroke-linecap'))
}

function numberOf(element: Element | undefined, name: string): number {
  return Number(element?.getAttribute(name) ?? 'NaN')
}

/** The start and the end of every line of a wall, in the order of its stretches. */
function endsOf(document: Document, wallId: string): Point[] {
  return inkOf(document, wallId)
    .filter((element) => element.localName === 'line')
    .flatMap((line) => [
      { x: numberOf(line, 'x1'), y: numberOf(line, 'y1') },
      { x: numberOf(line, 'x2'), y: numberOf(line, 'y2') },
    ])
}

/** The two ends of a wall itself: the start of its first line and the end of its last one. */
function outerEndsOf(document: Document, wallId: string): (Point | undefined)[] {
  const ends = endsOf(document, wallId)
  return [ends[0], ends.at(-1)]
}

/** The discs in the walls layer, of one wall or of all of them. */
function discsOf(document: Document, wallId?: string): Disc[] {
  return [...document.querySelectorAll('[data-layer="walls"] circle')]
    .filter((disc) => !wallId || disc.getAttribute('data-node-id') === `wall:${wallId}`)
    .map((disc) => ({
      nodeId: disc.getAttribute('data-node-id'),
      at: { x: numberOf(disc, 'cx'), y: numberOf(disc, 'cy') },
      radius: numberOf(disc, 'r'),
      fill: disc.getAttribute('fill'),
    }))
}

function discAt(
  wallId: string,
  at: Point | undefined,
  radius = HALF_DEFAULT_WALL_MM,
): Disc | object {
  return { nodeId: `wall:${wallId}`, at, radius, fill: WALL_INK }
}

/** The corners of the south wall, read from the walls that no opening cuts. */
function southCorners(document: Document): { west: Point | undefined; east: Point | undefined } {
  return { west: endsOf(document, 'west')[1], east: endsOf(document, 'east')[0] }
}

describe('SVG export of the corners of a wall with an opening', () => {
  it('fills the corner at each end of a wall with a window, after the stretch that reaches it', () => {
    const document = planWith(squareWalls(), [windowAt(2000)])
    const { west, east } = southCorners(document)

    expect(tagsOf(document, 'south')).toEqual(CUT_WALL)
    expect(discsOf(document)).toEqual([discAt('south', west), discAt('south', east)])
    expect(capsOf(document, 'south')).toEqual(['butt', 'butt'])
    for (const wallId of ['east', 'north', 'west']) {
      expect(tagsOf(document, wallId)).toEqual(['line'])
      expect(capsOf(document, wallId)).toEqual(['round'])
    }
  })

  it('draws two discs for a wall with two openings, and none at a jamb', () => {
    const document = planWith(squareWalls(), [windowAt(1000), windowAt(3000)])
    const { west, east } = southCorners(document)

    expect(tagsOf(document, 'south')).toEqual(['line', 'circle', 'line', 'line', 'circle'])
    expect(discsOf(document)).toEqual([discAt('south', west), discAt('south', east)])
  })

  it('draws no disc at an end of a wall that an opening is flush with', () => {
    const atStart = planWith(squareWalls(), [windowAt(WINDOW_WIDTH_MM / 2)])
    const atEnd = planWith(squareWalls(), [windowAt(SIDE_MM - WINDOW_WIDTH_MM / 2)])

    expect(discsOf(atStart)).toEqual([discAt('south', southCorners(atStart).east)])
    expect(discsOf(atEnd)).toEqual([discAt('south', southCorners(atEnd).west)])
  })

  it('draws no line and no disc for a wall that an opening spans from end to end', () => {
    const document = planWith(squareWalls(), [windowAt(SIDE_MM / 2, SIDE_MM)])

    expect(tagsOf(document, 'south')).toEqual([])
    expect(discsOf(document)).toEqual([])
  })

  it('sizes the disc of a masonry wall from its effective thickness', () => {
    const south = { ...southWall(), constructionProfile: 'solid-masonry-brick' }
    const radius = effectiveWallThickness(south) / 2
    const document = planWith(squareWalls(south), [windowAt(2000)])

    expect(radius).toBeGreaterThan(HALF_DEFAULT_WALL_MM)
    expect(discsOf(document).map((disc) => disc.radius)).toEqual([radius, radius])
  })

  it('puts the discs of a slanted wall on the two ends of the wall', () => {
    const slope = createWall(SOUTH_WEST, { x: 3000, y: 4000 }, { id: 'south' })
    const document = planWith([slope], [windowAt(2500)])
    const [start, end] = outerEndsOf(document, 'south')

    expect(discsOf(document)).toEqual([discAt('south', start), discAt('south', end)])
  })

  it('fills the ends of the facets of a bay and of the wall that the bay opens', () => {
    const document = planOf(houseProject(houseFloor([southBay()])))
    const cut = ['south', ...BAY_FACETS.map((index) => `bay:bay-1:facet:${index}`)]

    for (const wallId of cut) {
      const [start, end] = outerEndsOf(document, wallId)

      expect(tagsOf(document, wallId)).toEqual(CUT_WALL)
      expect(discsOf(document, wallId)).toEqual([
        discAt(wallId, start, HALF_HOUSE_WALL_MM),
        discAt(wallId, end, HALF_HOUSE_WALL_MM),
      ])
    }
  })
})
