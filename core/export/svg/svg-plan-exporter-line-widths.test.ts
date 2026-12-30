// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  HOUSE_FLOOR_ID,
  STOREY_MM,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  upperWalls,
} from '../../bay/bay-house-test-support'
import { createChimney, createDimension, createOpening, createStair } from '../../model/factories'
import type { Dimension, Opening, Project } from '../../model/types'
import { sampleRoof } from '../../roof/roof-samples-test-support'
import { createPlanPreview } from './plan-preview'
import { SvgPlanExporter } from './svg-plan-exporter'
import { wallPathsOf } from './wall-ink-test-support'

const JAMB_WIDTH = '20'
const THIN_WIDTH = '10'
const DIMENSION_INK = '#222222'
/** The dimension line, its two extension lines, and two barbs at each end. */
const LINES_OF_A_DIMENSION = 7
const SOUTH_DIMENSION: Dimension = createDimension({
  id: 'south-dimension',
  start: { x: 0, y: 0 },
  end: { x: 8000, y: 0 },
  offset: -600,
})
const WEST_DIMENSION: Dimension = createDimension({
  id: 'west-dimension',
  start: { x: 0, y: 6000 },
  end: { x: 0, y: 0 },
  offset: -600,
})

function windowOf(type: string): Opening {
  return createOpening({ id: 'window-1', type, hostWallId: 'south', position: 5000, width: 900 })
}

/** An invented house with one of each thing that the plan strokes. */
function fullHouse(southWindow: Opening = windowOf('garden-window')): Project {
  const door = createOpening({
    id: 'door-1',
    type: 'single-swing-door',
    hostWallId: 'south',
    position: 1500,
  })
  const ground = houseFloor([], {
    openings: [door, southWindow],
    dimensions: [SOUTH_DIMENSION, WEST_DIMENSION],
    roofs: [sampleRoof()],
  })
  const upper = houseFloor([], { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: upperWalls() })
  const stair = createStair({
    id: 'stair-1',
    position: { x: 6500, y: 3000 },
    connection: { fromFloorId: HOUSE_FLOOR_ID, toFloorId: UPPER_FLOOR_ID },
  })
  const chimney = createChimney({
    id: 'stack-1',
    position: { x: 1500, y: 4000 },
    baseFloorId: HOUSE_FLOOR_ID,
  })
  return { ...houseProject(ground, upper), stairs: [stair], chimneys: [chimney] }
}

function parse(content: string): Document {
  return new DOMParser().parseFromString(content, 'image/svg+xml')
}

function exportOf(project: Project): Document {
  return parse(new SvgPlanExporter().export(project).content)
}

function strokedIn(root: Document | Element | null): Element[] {
  return [...(root?.querySelectorAll('[stroke]') ?? [])]
}

function strokedInGroup(document: Document, nodeId: string): Element[] {
  return strokedIn(document.querySelector(`g[data-node-id="${nodeId}"]`))
}

function widthsOf(elements: readonly Element[]): (string | null)[] {
  return elements.map((element) => element.getAttribute('stroke-width'))
}

function linesWithoutAWidth(document: Document): string[] {
  return strokedIn(document)
    .filter((element) => !(Number(element.getAttribute('stroke-width')) > 0))
    .map((element) => element.outerHTML)
}

/** The kinds of node that the drawing names, as the prefixes of its node ids. */
function kindsDrawn(document: Document): string[] {
  const ids = [...document.querySelectorAll('[data-node-id]')].map(
    (element) => element.getAttribute('data-node-id') ?? '',
  )
  return [...new Set(ids.map((id) => id.slice(0, id.indexOf(':'))))].sort()
}

describe('the lines of the SVG plan export', () => {
  it('states a width above zero on every line of a full house', () => {
    const document = exportOf(fullHouse())

    expect(kindsDrawn(document)).toEqual(
      expect.arrayContaining(['chimney', 'dimension', 'opening', 'roof']),
    )
    expect(wallPathsOf(document)).toHaveLength(2)
    expect(linesWithoutAWidth(document)).toEqual([])
  })

  it('states a width above zero on every line of the preview of that house', () => {
    const document = parse(createPlanPreview(fullHouse()) ?? '')

    expect(kindsDrawn(document)).toEqual(expect.arrayContaining(['chimney', 'opening']))
    expect(wallPathsOf(document)).toHaveLength(1)
    expect(linesWithoutAWidth(document)).toEqual([])
  })

  it('draws the jambs of a door 20 mm wide', () => {
    const jambs = strokedInGroup(exportOf(fullHouse()), 'opening:door-1')

    expect(widthsOf(jambs)).toEqual([JAMB_WIDTH, JAMB_WIDTH])
  })

  it('draws the box of a projecting window 10 mm wide, and its jambs 20 mm', () => {
    // A window that does not project, in the same place, draws the jambs alone.
    const plain = exportOf(fullHouse(windowOf('double-hung-window')))
    const jambs = strokedInGroup(plain, 'opening:window-1').map((element) => element.outerHTML)
    const drawn = strokedInGroup(exportOf(fullHouse()), 'opening:window-1')
    const box = drawn.filter((element) => !jambs.includes(element.outerHTML))

    expect(widthsOf(strokedInGroup(plain, 'opening:window-1'))).toEqual([JAMB_WIDTH, JAMB_WIDTH])
    expect(drawn.length - box.length).toBe(jambs.length)
    expect(box.length).toBeGreaterThan(0)
    expect(widthsOf(box)).toEqual(box.map(() => THIN_WIDTH))
  })

  it('draws the dimension line, the extension lines, and the arrowheads 10 mm wide', () => {
    const lines = strokedInGroup(exportOf(fullHouse()), 'dimension:south-dimension')

    expect(widthsOf(lines)).toEqual(Array<string>(LINES_OF_A_DIMENSION).fill(THIN_WIDTH))
  })

  it('draws the dimension line, the extension lines, and the arrowheads in dark ink', () => {
    const lines = strokedInGroup(exportOf(fullHouse()), 'dimension:south-dimension')

    expect(lines.map((line) => line.getAttribute('stroke'))).toEqual(
      Array<string>(LINES_OF_A_DIMENSION).fill(DIMENSION_INK),
    )
  })
})
