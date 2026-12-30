// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  deriveSceneGraph,
  formatArea,
} from '../../'
import { createDimension } from '../../model/factories'
import type { Project } from '../../model/types'
import { roomLabelAnchor } from '../../scene/room-label-anchor'
import { SvgPlanExporter } from './svg-plan-exporter'
import {
  FIRST_FLOOR_ID,
  FIRST_FLOOR_WALL_OVERHANG_MM,
  createSingleRoomProject,
  createTwoFloorProject,
  soleDerivedRoom,
} from './svg-plan-exporter-test-fixtures'
import { svgPlanLabelBounds, svgPlanLabels } from './svg-plan-labels'
import { wallBoxOf } from './wall-ink-test-support'

const LINE_ADVANCE_MM = 320
const EM_MM = 280
const DESCENT_MM = 84
/** The fixture room is 4000 wide; its south dimension lies 600 outside the wall. */
const SOUTH_MIDPOINT = { x: 2000, y: -600 }
const UNIT_SYSTEMS = [
  { system: 'metric', preferences: DEFAULT_METRIC_PREFERENCES, southLength: '4.00 m' },
  { system: 'imperial', preferences: DEFAULT_IMPERIAL_PREFERENCES, southLength: `13'1 1/2"` },
]

/** The fixture room with a dimension outside its south wall. */
function dimensionedRoom(name?: string): Project {
  const project = createSingleRoomProject(name === undefined ? undefined : { name })
  const dimension = createDimension({
    id: 'south-dimension',
    start: { x: 0, y: 0 },
    end: { x: 4000, y: 0 },
    offset: -600,
  })
  return {
    ...project,
    floors: project.floors.map((floor) => ({ ...floor, dimensions: [dimension] })),
  }
}

describe('svgPlanLabels', () => {
  it.each(UNIT_SYSTEMS)(
    'lists the name and area of a room, then the dimension texts, in $system units',
    ({ preferences, southLength }) => {
      const project = dimensionedRoom('Parlor')
      const room = soleDerivedRoom(project)
      const anchor = roomLabelAnchor(room)

      expect(svgPlanLabels(deriveSceneGraph(project), preferences)).toEqual([
        { text: 'Parlor', at: anchor },
        {
          text: formatArea(room.area, preferences),
          at: { x: anchor.x, y: anchor.y - LINE_ADVANCE_MM },
        },
        { text: southLength, at: SOUTH_MIDPOINT },
      ])
    },
  )

  it('puts the area of an unnamed room at the label anchor', () => {
    const project = createSingleRoomProject()
    const room = soleDerivedRoom(project)

    expect(svgPlanLabels(deriveSceneGraph(project), DEFAULT_METRIC_PREFERENCES)).toEqual([
      { text: formatArea(room.area, DEFAULT_METRIC_PREFERENCES), at: roomLabelAnchor(room) },
    ])
  })
})

describe('svgPlanLabelBounds', () => {
  it.each([
    { kind: 'wide characters', text: 'MWmw@%', ems: 6 },
    { kind: 'characters from U+2E80 up', text: '\u2e80\u6f22', ems: 2 },
    { kind: 'a character outside the basic plane', text: '\u{1F3E0}', ems: 1 },
    { kind: 'other capitals', text: 'ABC', ems: 2.4 },
    { kind: 'other characters outside ASCII', text: '\u00e9\u00b2\u00c9', ems: 2.4 },
    { kind: 'the rest', text: "ab 1.'", ems: 3.9 },
  ])('boxes $kind around the middle of the baseline', ({ text, ems }) => {
    const bounds = svgPlanLabelBounds({ text, at: { x: 1000, y: 2000 } })

    const half = (ems * EM_MM) / 2
    expect(bounds.min.x).toBeCloseTo(1000 - half)
    expect(bounds.max.x).toBeCloseTo(1000 + half)
    expect(bounds.min.y).toBeCloseTo(2000 - DESCENT_MM)
    expect(bounds.max.y).toBeCloseTo(2000 + EM_MM)
  })
})

describe('the text of the SVG plan export', () => {
  it('is the labels of the plan, each at its projected place', () => {
    const project = createTwoFloorProject()
    const labels = svgPlanLabels(deriveSceneGraph(project), DEFAULT_METRIC_PREFERENCES)
    const { content } = new SvgPlanExporter().export(project)
    const document = new DOMParser().parseFromString(content, 'image/svg+xml')
    // The outer faces of the first floor's west and south walls lie half a wall past the plan
    // origin; the SVG y axis points down.
    const walls = wallBoxOf(document, FIRST_FLOOR_ID)
    const originX = walls.minX + FIRST_FLOOR_WALL_OVERHANG_MM
    const originY = walls.maxY - FIRST_FLOOR_WALL_OVERHANG_MM

    const texts = [...document.querySelectorAll('text')].map((element) => ({
      text: element.textContent,
      at: {
        x: Number(element.getAttribute('x')) - originX,
        y: originY - Number(element.getAttribute('y')),
      },
    }))

    expect(labels).not.toEqual([])
    expect(texts).toEqual(labels)
  })
})
