// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { boundsInsidePolygon } from '../../geometry/plan-hit'
import { STACK_SIZE_MM, stackAt, WALL_THICKNESS_MM } from '../../scene/room-cut-test-support'
import {
  L_SHAPE,
  oneRoomProject,
  onlyRoom,
  rectangleOutline,
  SHALLOW_ROOMS_AND_A_PASSAGE,
  TWO_SQUARES_AND_A_SHALLOW_PASSAGE,
  TWO_SQUARES_AND_A_PASSAGE,
  type OneRoom,
} from '../../scene/room-label-place-test-support'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { DEFAULT_METRIC_PREFERENCES, formatArea } from '../../units'
import { SvgPlanExporter } from './svg-plan-exporter'
import { svgPlanLabelBounds, svgPlanLabels } from './svg-plan-labels'
import { wallBoxOf } from './wall-ink-test-support'

const LINE_ADVANCE_MM = 320
const NAME = 'Parlor'

/** The text of each room label line of the export, at its place of the plan. */
function exportedRoomLines(room: OneRoom) {
  const { content } = new SvgPlanExporter().export(oneRoomProject(room))
  const document = new DOMParser().parseFromString(content, 'image/svg+xml')
  // The outer faces of the west and south walls lie half a wall past the plan origin; the SVG
  // y axis points down.
  const inked = wallBoxOf(document)
  const origin = { x: inked.minX + WALL_THICKNESS_MM / 2, y: inked.maxY - WALL_THICKNESS_MM / 2 }
  return [...document.querySelectorAll('[data-layer="room-labels"] text')].map((element) => ({
    text: element.textContent,
    at: {
      x: Number(element.getAttribute('x')) - origin.x,
      y: origin.y - Number(element.getAttribute('y')),
    },
  }))
}

/** A line of this text centered at this place of the plan. */
function lineAt(text: unknown, x: number, y: number) {
  return { text, at: { x: expect.closeTo(x), y: expect.closeTo(y) } }
}

function areaTextOf(room: OneRoom): string {
  return formatArea(onlyRoom(room).area, DEFAULT_METRIC_PREFERENCES)
}

/** The name of the room at this place, and its area below it. */
function namedLinesAt(room: OneRoom, x: number, y: number) {
  return [lineAt(NAME, x, y), lineAt(areaTextOf(room), x, y - LINE_ADVANCE_MM)]
}

describe('the room label of an SVG plan export', () => {
  const passage = { outline: TWO_SQUARES_AND_A_PASSAGE, name: NAME }
  const ell = { outline: L_SHAPE, name: NAME }

  it('leaves a passage too narrow for the name and stands in a square room', () => {
    expect(exportedRoomLines(passage)).toEqual(namedLinesAt(passage, 1500, 1500))
  })

  it('is written inside the arm of an L-shaped room that is wide enough', () => {
    expect(exportedRoomLines(ell)).toEqual(namedLinesAt(ell, 3000, 600))
  })

  it('puts the area of an unnamed L-shaped room inside the arm that holds it', () => {
    const unnamed = { outline: L_SHAPE }

    expect(exportedRoomLines(unnamed)).toEqual([lineAt(areaTextOf(unnamed), 3000, 600)])
  })

  it.each([
    { shape: 'two rooms joined by a passage', room: passage },
    { shape: 'a named L-shaped room', room: ell },
    { shape: 'an unnamed L-shaped room', room: { outline: L_SHAPE } },
  ])('keeps the box of each line on the floor of $shape', ({ room }) => {
    const { clearPolygon } = onlyRoom(room)
    const graph = deriveSceneGraph(oneRoomProject(room))

    const off = svgPlanLabels(graph, DEFAULT_METRIC_PREFERENCES).filter(
      (label) => !boundsInsidePolygon(svgPlanLabelBounds(label), clearPolygon),
    )

    expect(off).toEqual([])
  })

  it('writes both lines at the anchor when no place holds the name', () => {
    const closet = { outline: rectangleOutline(1200, 3000), name: NAME }

    expect(exportedRoomLines(closet)).toEqual(namedLinesAt(closet, 600, 1500))
  })

  it('stands at the label anchor when both lines fit there', () => {
    const wide = { outline: rectangleOutline(5000, 4000), name: NAME }

    expect(exportedRoomLines(wide)).toEqual(namedLinesAt(wide, 2500, 2000))
  })

  it('stands beside a chimney stack in the middle of the room', () => {
    const stack = stackAt({ x: 2500, y: 2000 })
    const stacked = { outline: rectangleOutline(5000, 4000), name: NAME, stacks: [stack] }
    const besideTheStack = (57 + 2500 - STACK_SIZE_MM / 2) / 2

    const [name, area, ...others] = exportedRoomLines(stacked)

    expect(others).toEqual([])
    expect(name).toEqual(lineAt(NAME, besideTheStack, 2000))
    expect(area?.at).toEqual(lineAt(NAME, besideTheStack, 2000 - LINE_ADVANCE_MM).at)
  })

  it('leaves an anchor that holds only the name for a place that holds both lines', () => {
    const joined = { outline: TWO_SQUARES_AND_A_SHALLOW_PASSAGE, name: NAME }

    expect(exportedRoomLines(joined)).toEqual(namedLinesAt(joined, 1500, 607))
  })

  it('goes where the name fits when no place holds both lines', () => {
    const shallow = { outline: SHALLOW_ROOMS_AND_A_PASSAGE, name: NAME }

    expect(exportedRoomLines(shallow)).toEqual(namedLinesAt(shallow, 1500, 400))
  })
})
