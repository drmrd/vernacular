import { describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  deriveSceneGraph,
  formatArea,
  pointInPolygon,
  roomLabelAnchor,
  rotatePoint,
  type Chimney,
  type Point,
  type RoomSceneNode,
} from '../../core'
import { regionsArea } from '../../core/geometry/region-difference'
import {
  floorWithWalls,
  GROUND,
  projectOf,
  roomAt,
  stackAt,
  wallsAround,
} from '../../core/scene/room-cut-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { LABEL_FONT_SIZE_PX } from './label-constants'
import { labelBox } from './room-label'
import { screenToWorld, worldToScreen, type ScreenPoint, type Viewport } from './viewport'

/** A room to label, and a zoom in pixels per millimeter at which its floor holds both lines. */
interface ShapedRoom {
  readonly shape: string
  readonly room: RoomSceneNode
  readonly roomyScale: number
}

interface Plan {
  readonly shape: string
  readonly name: string
  readonly outlines: readonly (readonly Point[])[]
  /** A point of the floor of the labeled room, before the turn. */
  readonly probe: Point
  readonly turns: readonly number[]
  readonly stacks?: readonly Chimney[]
  readonly roomyScale?: number
}

const ORIGIN: Point = { x: 0, y: 0 }
const DEGREES_PER_HALF_TURN = 180
const ROOMY_SCALE = 0.1

function box(width: number, depth: number, min: Point = ORIGIN): Point[] {
  return [
    min,
    { x: min.x + width, y: min.y },
    { x: min.x + width, y: min.y + depth },
    { x: min.x, y: min.y + depth },
  ]
}

const L_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 1200 },
  { x: 1200, y: 1200 },
  { x: 1200, y: 6000 },
  { x: 0, y: 6000 },
]

const U_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 6000, y: 0 },
  { x: 6000, y: 5000 },
  { x: 4800, y: 5000 },
  { x: 4800, y: 1200 },
  { x: 1200, y: 1200 },
  { x: 1200, y: 5000 },
  { x: 0, y: 5000 },
]

const HALL: Plan = {
  shape: 'hall',
  name: 'Hall T',
  outlines: [box(6000, 1200)],
  probe: { x: 500, y: 500 },
  turns: [30, 45, 60, 150],
}

const PLANS: readonly Plan[] = [
  HALL,
  {
    shape: 'L room',
    name: 'Hall',
    outlines: [L_OUTLINE],
    probe: { x: 500, y: 500 },
    turns: [0, 30, 90, 180, 270],
  },
  {
    shape: 'U gallery',
    name: 'Gallery',
    outlines: [U_OUTLINE],
    probe: { x: 500, y: 500 },
    turns: [0, 90],
  },
  {
    shape: 'ring around a court',
    name: 'Cloister',
    outlines: [box(6000, 4000), box(2000, 2000, { x: 2000, y: 1000 })],
    probe: { x: 500, y: 500 },
    turns: [0, 30],
  },
  {
    shape: 'room with a stack beside its middle',
    name: 'Parlor',
    outlines: [box(6000, 4000)],
    probe: { x: 500, y: 500 },
    turns: [0],
    stacks: [stackAt({ x: 3450, y: 2000 })],
    roomyScale: 0.3,
  },
]

function turned(point: Point, degrees: number): Point {
  return rotatePoint(point, ORIGIN, (degrees * Math.PI) / DEGREES_PER_HALF_TURN)
}

function unnamedRoomOfPlan(plan: Plan, degrees: number): RoomSceneNode {
  const walls = plan.outlines.flatMap((outline, index) =>
    wallsAround(
      `outline-${index}`,
      outline.map((corner) => turned(corner, degrees)),
    ),
  )
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], [...(plan.stacks ?? [])])
  return roomAt(deriveSceneGraph(project), GROUND, turned(plan.probe, degrees))
}

function roomOfPlan(plan: Plan, degrees: number): RoomSceneNode {
  return { ...unnamedRoomOfPlan(plan, degrees), name: plan.name }
}

function shapedRooms(): ShapedRoom[] {
  return PLANS.flatMap((plan) =>
    plan.turns.map((degrees) => ({
      shape: `${plan.shape} turned by ${degrees} degrees`,
      room: roomOfPlan(plan, degrees),
      roomyScale: plan.roomyScale ?? ROOMY_SCALE,
    })),
  )
}

const LINE_OFFSET_PX = 7
const SCALE_STEPS_PER_UNIT = 1000
const LOWEST_SWEPT_STEP = 10
const HIGHEST_SWEPT_STEP = 300
const SAMPLES_ACROSS = 24
const SAMPLES_DOWN = 4
const TOUCH_ALLOWANCE_PX = 0.01

function paintedLines(room: RoomSceneNode, viewport: Viewport) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [],
    rooms: [room],
    viewport,
    width: 800,
    height: 600,
    selectedIds: new Set<string>(),
    roomLabels: { preferences: DEFAULT_METRIC_PREFERENCES },
  })
  return recorder.texts
}

/** Inside the wall faces, outside every void, and off every stack. */
function isOnFloor(screen: ScreenPoint, room: RoomSceneNode, viewport: Viewport): boolean {
  const point = screenToWorld(screen, viewport)
  const regions = room.cut?.clear ?? [{ outline: room.clearPolygon, holes: room.holes ?? [] }]
  return regions.some(
    (region) =>
      pointInPolygon(point, region.outline) &&
      !region.holes.some((hole) => pointInPolygon(point, hole)),
  )
}

function samplesOfTextBox(text: string, center: ScreenPoint): ScreenPoint[] {
  const { min, max } = labelBox(text, center, { sizePx: LABEL_FONT_SIZE_PX })
  const width = max.x - min.x - 2 * TOUCH_ALLOWANCE_PX
  const height = max.y - min.y - 2 * TOUCH_ALLOWANCE_PX
  return Array.from({ length: SAMPLES_ACROSS + 1 }, (_, across) =>
    Array.from({ length: SAMPLES_DOWN + 1 }, (_, down) => ({
      x: min.x + TOUCH_ALLOWANCE_PX + (width * across) / SAMPLES_ACROSS,
      y: min.y + TOUCH_ALLOWANCE_PX + (height * down) / SAMPLES_DOWN,
    })),
  ).flat()
}

function linesOffTheFloor(room: RoomSceneNode, viewport: Viewport): string[] {
  return paintedLines(room, viewport)
    .filter(({ text, x, y }) =>
      samplesOfTextBox(text, { x, y }).some((sample) => !isOnFloor(sample, room, viewport)),
    )
    .map(({ text }) => `${text} at scale ${viewport.scale}`)
}

function sweptViewports(): Viewport[] {
  const count = HIGHEST_SWEPT_STEP - LOWEST_SWEPT_STEP + 1
  return Array.from({ length: count }, (_, index) => ({
    scale: (LOWEST_SWEPT_STEP + index) / SCALE_STEPS_PER_UNIT,
  }))
}

function areaTextOf(room: RoomSceneNode): string {
  const area = room.cut === undefined ? room.area : regionsArea(room.cut.clear)
  return formatArea(area, DEFAULT_METRIC_PREFERENCES)
}

describe('the plan label of a room of any shape and direction', () => {
  it.each(shapedRooms())('paints no line off the floor at any zoom ($shape)', ({ room }) => {
    const offTheFloor = sweptViewports().flatMap((viewport) => linesOffTheFloor(room, viewport))

    expect(offTheFloor).toEqual([])
  })

  it.each(shapedRooms())(
    'keeps both lines at the label anchor where the floor has room ($shape)',
    ({ room, roomyScale }) => {
      const viewport = { scale: roomyScale }
      const anchor = worldToScreen(roomLabelAnchor(room), viewport)

      const painted = paintedLines(room, viewport)

      expect(painted.map((line) => line.text)).toEqual([room.name, areaTextOf(room)])
      expect(painted[0]!.x).toBeCloseTo(anchor.x)
      expect(painted[0]!.y).toBeCloseTo(anchor.y - LINE_OFFSET_PX)
      expect(painted[1]!.x).toBeCloseTo(anchor.x)
      expect(painted[1]!.y).toBeCloseTo(anchor.y + LINE_OFFSET_PX)
    },
  )
})

/** A zoom at which the floor of the hall turned by 30 degrees holds one label line and not two. */
const ONE_LINE_SCALE = 0.033

describe('the plan label of a turned hall too tight for two lines', () => {
  const unnamed = unnamedRoomOfPlan(HALL, 30)

  it.each([
    { kind: 'named', room: roomOfPlan(HALL, 30), line: HALL.name },
    { kind: 'unnamed', room: unnamed, line: areaTextOf(unnamed) },
  ])('paints one line at the label anchor ($kind hall)', ({ room, line }) => {
    const viewport = { scale: ONE_LINE_SCALE }
    const anchor = worldToScreen(roomLabelAnchor(room), viewport)

    const painted = paintedLines(room, viewport)

    expect(painted).toEqual([expect.objectContaining({ text: line, x: anchor.x, y: anchor.y })])
  })
})
