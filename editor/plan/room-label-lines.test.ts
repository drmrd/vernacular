import { describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  formatArea,
  planBoundsOf,
  roomLabelAnchor,
  type RoomSceneNode,
} from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { drawPlan, drawRoomLabel } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { centerOf, layoutRoomLabels } from './label-layout'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { worldToScreen, type Viewport } from './viewport'

const OPTIONS = { preferences: DEFAULT_METRIC_PREFERENCES }
const LINE_OFFSET_PX = 7
const HALF_TEXT_HEIGHT_PX = 6
const WALL_THICKNESS_MM = 114
const SCALE_STEPS_PER_UNIT = 1000
const LOWEST_SWEPT_STEP = 10
const HIGHEST_SWEPT_STEP = 200
const FINE_STEPS_PER_UNIT = 10_000

interface Footprint {
  width: number
  depth: number
}

const LOW_HALL: Footprint = { width: 6000, depth: 1200 }
const SHALLOW_ROOM: Footprint = { width: 6000, depth: 1300 }
const SMALL_ROOM: Footprint = { width: 4000, depth: 3000 }
const LARGE_ROOM: Footprint = { width: 10_000, depth: 4000 }

function roomOf(footprint: Footprint, name?: string, originX = 0): RoomSceneNode {
  const { width, depth } = footprint
  const polygon = [
    { x: originX, y: 0 },
    { x: originX + width, y: 0 },
    { x: originX + width, y: depth },
    { x: originX, y: depth },
  ]
  return sceneNode<RoomSceneNode>({
    id: `room:${originX}`,
    kind: 'room',
    floorId: 'f',
    polygon,
    clearPolygon: polygon,
    area: width * depth,
    ...(name === undefined ? {} : { name }),
  })
}

function areaTextOf(room: RoomSceneNode): string {
  return formatArea(room.area, DEFAULT_METRIC_PREFERENCES)
}

function paintedPlan(rooms: readonly RoomSceneNode[], viewport: Viewport) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [],
    rooms,
    viewport,
    width: 800,
    height: 600,
    selectedIds: new Set<string>(),
    roomLabels: OPTIONS,
  })
  return recorder.texts
}

function screenAnchorOf(room: RoomSceneNode, viewport: Viewport) {
  return worldToScreen(roomLabelAnchor(room), viewport)
}

function layoutKind(room: RoomSceneNode, viewport: Viewport) {
  return layoutRoomLabels([room], viewport, OPTIONS)[0]!.kind
}

function linesOfKind(room: RoomSceneNode, viewport: Viewport): string[] {
  const name = room.name!
  const area = areaTextOf(room)
  const linesByKind = new Map([
    ['full', [name, area]],
    ['name-only', [name]],
    ['area-only', [area]],
    ['hidden', []],
  ])
  return linesByKind.get(layoutKind(room, viewport))!
}

function textsOutsideTheFootprint(room: RoomSceneNode, viewport: Viewport): string[] {
  const corners = room.polygon.map((corner) => worldToScreen(corner, viewport))
  const { min, max } = planBoundsOf(corners)!
  return paintedPlan([room], viewport)
    .filter(
      ({ x, y }) =>
        x < min.x ||
        x > max.x ||
        y - HALF_TEXT_HEIGHT_PX < min.y ||
        y + HALF_TEXT_HEIGHT_PX > max.y,
    )
    .map((entry) => entry.text)
}

function sweptViewports(): Viewport[] {
  const count = HIGHEST_SWEPT_STEP - LOWEST_SWEPT_STEP + 1
  return Array.from({ length: count }, (_, index) => ({
    scale: (LOWEST_SWEPT_STEP + index) / SCALE_STEPS_PER_UNIT,
  }))
}

function lowestViewportWithBothLines(room: RoomSceneNode): Viewport {
  for (let step = 1; step <= FINE_STEPS_PER_UNIT; step += 1) {
    const viewport = { scale: step / FINE_STEPS_PER_UNIT }
    if (layoutKind(room, viewport) === 'full') return viewport
  }
  throw new Error('no scale gives both lines')
}

describe('the lines of a room label on the plan', () => {
  it('shows the name alone, at the anchor, in a room too low for two lines', () => {
    const viewport = { scale: 0.02 }
    const hall = roomOf(LOW_HALL, 'Hall')

    const painted = paintedPlan([hall], viewport)

    expect(painted.map((entry) => entry.text)).toEqual(['Hall'])
    expect(painted[0]!.y).toBeCloseTo(screenAnchorOf(hall, viewport).y)
  })

  it('centers the name and the area on the anchor in a room that holds both', () => {
    const viewport = { scale: 0.08 }
    const hall = roomOf(LOW_HALL, 'Hall')
    const anchor = screenAnchorOf(hall, viewport)

    const painted = paintedPlan([hall], viewport)

    expect(painted.map((entry) => entry.text)).toEqual(['Hall', areaTextOf(hall)])
    expect(painted[0]!.y).toBeCloseTo(anchor.y - LINE_OFFSET_PX)
    expect(painted[1]!.y).toBeCloseTo(anchor.y + LINE_OFFSET_PX)
  })

  it('shows the area of an unnamed room at the anchor', () => {
    const viewport = { scale: 0.08 }
    const room = roomOf(SMALL_ROOM)
    const anchor = screenAnchorOf(room, viewport)

    expect(paintedPlan([room], viewport)).toEqual([
      expect.objectContaining({ text: areaTextOf(room), x: anchor.x, y: anchor.y }),
    ])
  })

  it.each([
    { footprint: SHALLOW_ROOM, name: 'Hall' },
    { footprint: SMALL_ROOM, name: 'WC' },
    { footprint: LARGE_ROOM, name: 'Ballroom' },
  ])(
    'paints the lines the layout chose, inside the $name, at every zoom',
    ({ footprint, name }) => {
      const room = roomOf(footprint, name)

      const wrong = sweptViewports().flatMap((viewport) => {
        const painted = paintedPlan([room], viewport).map((entry) => entry.text)
        const expected = linesOfKind(room, viewport)
        const outside = textsOutsideTheFootprint(room, viewport)
        const agrees = painted.join('|') === expected.join('|') && outside.length === 0
        return agrees ? [] : [{ scale: viewport.scale, painted, expected, outside }]
      })

      expect(wrong).toEqual([])
    },
  )

  it('keeps the area off the south wall at the lowest zoom that shows it', () => {
    const room = roomOf(SHALLOW_ROOM, 'Hall')
    const viewport = lowestViewportWithBothLines(room)
    const southWallFace = worldToScreen({ x: 0, y: WALL_THICKNESS_MM / 2 }, viewport).y

    const area = paintedPlan([room], viewport).find((entry) => entry.text === areaTextOf(room))!

    expect(southWallFace).toBeGreaterThan(screenAnchorOf(room, viewport).y)
    expect(area.y + HALF_TEXT_HEIGHT_PX).toBeLessThanOrEqual(southWallFace)
  })

  it('centers both lines in the box of a label that another label pushed aside', () => {
    const viewport = { scale: 1 }
    const rooms = [roomOf(SMALL_ROOM, 'WC'), roomOf(SMALL_ROOM, 'WC', 10)]
    const boxes = layoutRoomLabels(rooms, viewport, OPTIONS).map((entry) => entry.box)

    const painted = paintedPlan(rooms, viewport)

    expect(centerOf(boxes[0]!)).not.toEqual(screenAnchorOf(rooms[0]!, viewport))
    expect(painted).toHaveLength(2 * rooms.length)
    boxes.forEach((box, index) => {
      const center = centerOf(box)
      const [nameLine, areaLine] = painted.slice(2 * index, 2 * index + 2)
      expect(nameLine!.x).toBeCloseTo(center.x)
      expect(nameLine!.y).toBeCloseTo(center.y - LINE_OFFSET_PX)
      expect(areaLine!.x).toBeCloseTo(center.x)
      expect(areaLine!.y).toBeCloseTo(center.y + LINE_OFFSET_PX)
    })
  })
})

describe('drawRoomLabel for a chosen kind of label', () => {
  const viewport = { scale: 0.08 }
  const room = roomOf(SMALL_ROOM, 'Parlor')
  const options = { viewport, ...OPTIONS, label: DEFAULT_PLAN_PALETTE.label }

  it('paints only the name, at the anchor, for a name-only label', () => {
    const recorder = recordingContext()
    const anchor = screenAnchorOf(room, viewport)

    drawRoomLabel(recorder.ctx, room, { ...options, kind: 'name-only' })

    expect(recorder.texts).toEqual([
      expect.objectContaining({ text: 'Parlor', x: anchor.x, y: anchor.y }),
    ])
  })

  it('paints nothing for a hidden label', () => {
    const recorder = recordingContext()

    drawRoomLabel(recorder.ctx, room, { ...options, kind: 'hidden' })

    expect(recorder.texts).toEqual([])
  })
})
