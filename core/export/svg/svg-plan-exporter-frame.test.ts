// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { DEFAULT_IMPERIAL_PREFERENCES } from '../../'
import { createDimension, createFloor, createWall } from '../../model/factories'
import type { Dimension, Point, Project, Wall } from '../../model/types'
import { createPlanPreview } from './plan-preview'
import { SvgPlanExporter, type SvgPlanExportOptions } from './svg-plan-exporter'
import { createSingleRoomProject } from './svg-plan-exporter-test-fixtures'

const MARGIN_MM = 100
const STONE_PROFILE = 'solid-masonry-stone'
const STONE_THICKNESS_MM = 316
const LONG_NAME = "Butler's Pantry Passage"
const SIDES = ['south', 'east', 'north', 'west'] as const
type Side = (typeof SIDES)[number]

interface House {
  width: number
  depth: number
  wall?: Partial<Wall>
  dimensioned?: readonly Side[]
  name?: string
  units?: Project['meta']['units']
}

/** The ends of each side of the house, counterclockwise from the plan origin. */
function sideEnds({ width, depth }: House): Record<Side, readonly [Point, Point]> {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: width, y: 0 }
  const northEast = { x: width, y: depth }
  const northWest = { x: 0, y: depth }
  return {
    south: [southWest, southEast],
    east: [southEast, northEast],
    north: [northEast, northWest],
    west: [northWest, southWest],
  }
}

/** One rectangular room, with an overall dimension 600 outside each side that asks for one. */
function houseOf(house: House): Project {
  const ends = sideEnds(house)
  const walls = SIDES.map((side) => ({
    ...createWall(...ends[side], { id: side }),
    ...house.wall,
  }))
  const dimensions: Dimension[] = (house.dimensioned ?? []).map((side) => {
    const [start, end] = ends[side]
    return createDimension({ id: `${side}-dimension`, start, end, offset: -600 })
  })
  const project = createSingleRoomProject()
  const floor = { ...createFloor('Ground', { id: 'floor-a', walls }), dimensions }
  const boundary = walls.map((wall) => ({ wallId: wall.id }))
  const record = { id: 'room-a', floorId: floor.id, boundary }
  return {
    ...project,
    meta: { ...project.meta, units: house.units ?? 'metric' },
    floors: [floor],
    roomRecords: house.name === undefined ? [] : [{ ...record, name: house.name }],
  }
}

function parse(content: string): Document {
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function exportOf(project: Project, options?: SvgPlanExportOptions): Document {
  return parse(new SvgPlanExporter().export(project, options).content)
}

interface Box {
  what: string
  minX: number
  minY: number
  maxX: number
  maxY: number
}

function numberOf(element: Element, name: string): number {
  return Number(element.getAttribute(name))
}

/** A narrow reading of each line of text: half an em a character, 1 em up and 0.2 em down. */
function textBoxes(document: Document): Box[] {
  return [...document.querySelectorAll('text')].map((element) => {
    const what = element.textContent ?? ''
    const em = numberOf(element, 'font-size')
    const [x, y] = [numberOf(element, 'x'), numberOf(element, 'y')]
    const half = (what.length * em) / 4
    return { what, minX: x - half, maxX: x + half, minY: y - em, maxY: y + em / 5 }
  })
}

/** A box around each end of each wall stroke, and around each corner disc. */
function wallInkBoxes(document: Document): Box[] {
  const around = (element: Element, [x, y]: [string, string], reach: number): Box => {
    const at = { x: numberOf(element, x), y: numberOf(element, y) }
    const what = element.outerHTML
    return { what, minX: at.x - reach, maxX: at.x + reach, minY: at.y - reach, maxY: at.y + reach }
  }
  return [...document.querySelectorAll('[data-node-id^="wall:"]')].flatMap((element) => {
    if (element.localName === 'circle') {
      return [around(element, ['cx', 'cy'], numberOf(element, 'r'))]
    }
    const reach = numberOf(element, 'stroke-width') / 2
    return [around(element, ['x1', 'y1'], reach), around(element, ['x2', 'y2'], reach)]
  })
}

function sizeOf(document: Document): { width: number; height: number } {
  const [, , width, height] = (document.documentElement.getAttribute('viewBox') ?? '')
    .split(' ')
    .map(Number)
  return { width: width ?? Number.NaN, height: height ?? Number.NaN }
}

function textsOf(document: Document): string[] {
  return textBoxes(document).map((box) => box.what)
}

/** What of `boxes` reaches past the view box, after a check that there is something to hold. */
function outsideTheView(document: Document, boxes: readonly Box[]): string[] {
  const { width, height } = sizeOf(document)
  expect(boxes).not.toEqual([])
  return boxes
    .filter((box) => box.minX < 0 || box.minY < 0 || box.maxX > width || box.maxY > height)
    .map((box) => box.what)
}

describe('the frame of the SVG plan export around text', () => {
  it('holds every text of a room dimensioned on all four sides', () => {
    const document = exportOf(houseOf({ width: 10000, depth: 8000, dimensioned: SIDES }))

    expect(outsideTheView(document, textBoxes(document))).toEqual([])
  })

  it.each(
    SIDES.flatMap((side) => [
      { side, units: 'metric' as const },
      { side, units: 'imperial' as const },
    ]),
  )('holds the text of one dimension on the $side side in $units units', ({ side, units }) => {
    const project = houseOf({ width: 10000, depth: 8000, dimensioned: [side], units })
    const document = exportOf(project)

    expect(outsideTheView(document, textBoxes(document))).toEqual([])
  })

  it('holds a room name that is wider than its room', () => {
    const document = exportOf(houseOf({ width: 1000, depth: 3000, name: LONG_NAME }))

    expect(textsOf(document)).toContain(LONG_NAME)
    expect(outsideTheView(document, textBoxes(document))).toEqual([])
  })

  it('measures and draws its text in the units asked for, over those of the project', () => {
    const house: House = { width: 10000, depth: 8000, dimensioned: ['east'] }

    const asked = exportOf(houseOf(house), { preferences: DEFAULT_IMPERIAL_PREFERENCES })

    const imperial = exportOf(houseOf({ ...house, units: 'imperial' }))
    expect(textsOf(asked)).toEqual(textsOf(imperial))
    expect(sizeOf(asked)).toEqual(sizeOf(imperial))
    expect(textsOf(asked)).not.toEqual(textsOf(exportOf(houseOf(house))))
  })
})

describe('the frame of the SVG plan export around walls', () => {
  it.each([
    {
      build: 'stone walls',
      wall: { constructionProfile: STONE_PROFILE },
      thickness: STONE_THICKNESS_MM,
    },
    { build: 'walls 305 thick', wall: { thickness: 305 }, thickness: 305 },
  ])('leaves the margin outside the full thickness of $build', ({ wall, thickness }) => {
    const document = exportOf(houseOf({ width: 4000, depth: 3000, wall }))
    const south = document.querySelector('line[data-node-id="wall:south"]')

    expect(sizeOf(document)).toEqual({
      width: 4000 + thickness + 2 * MARGIN_MM,
      height: 3000 + thickness + 2 * MARGIN_MM,
    })
    expect(Number(south?.getAttribute('x1'))).toBe(MARGIN_MM + thickness / 2)
    expect(Number(south?.getAttribute('y1'))).toBe(MARGIN_MM + thickness / 2 + 3000)
  })

  it('is that of the walls alone when annotations are off', () => {
    const house = { width: 1000, depth: 3000, name: LONG_NAME, dimensioned: SIDES }

    const document = exportOf(houseOf(house), { annotations: false })

    expect(sizeOf(document)).toEqual({
      width: 1000 + 114 + 2 * MARGIN_MM,
      height: 3000 + 114 + 2 * MARGIN_MM,
    })
  })

  it('cuts no wall and no text with no margin', () => {
    const house = { width: 1000, depth: 3000, name: LONG_NAME, dimensioned: SIDES }

    const document = exportOf(houseOf(house), { marginMm: 0 })

    const drawn = [...wallInkBoxes(document), ...textBoxes(document)]
    expect(outsideTheView(document, drawn)).toEqual([])
  })

  it('holds the round ends of a single slanted stone wall', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: 3000, y: 4000 }, { id: 'slope' })
    const project = houseOf({ width: 4000, depth: 3000 })
    const floors = [
      createFloor('Ground', {
        id: 'floor-a',
        walls: [{ ...wall, constructionProfile: STONE_PROFILE }],
      }),
    ]

    const document = exportOf({ ...project, floors })

    expect(outsideTheView(document, wallInkBoxes(document))).toEqual([])
  })

  it('holds the wall ink of the preview of a stone house', () => {
    const wall = { constructionProfile: STONE_PROFILE }
    const preview = createPlanPreview(houseOf({ width: 4000, depth: 3000, wall })) ?? ''
    const document = parse(preview)

    expect(sizeOf(document).width).toBe(4000 + STONE_THICKNESS_MM + 2 * MARGIN_MM)
    expect(outsideTheView(document, wallInkBoxes(document))).toEqual([])
  })
})
