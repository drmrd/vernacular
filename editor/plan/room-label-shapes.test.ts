import { describe, expect, it } from 'vitest'
import {
  roomLabelAnchor,
  rotatePoint,
  type Chimney,
  type Point,
  type RoomSceneNode,
} from '../../core'
import { stackAt, wallsAround } from '../../core/scene/room-cut-test-support'
import {
  areaTextOf,
  LINE_OFFSET_PX,
  linesOffTheFloor,
  paintedLines,
  roomWithin,
} from './room-label-floor-test-support'
import { worldToScreen, type Viewport } from './viewport'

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
  return roomWithin(walls, plan.stacks ?? [], turned(plan.probe, degrees))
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

const SCALE_STEPS_PER_UNIT = 1000
const LOWEST_SWEPT_STEP = 10
const HIGHEST_SWEPT_STEP = 300

function sweptViewports(): Viewport[] {
  const count = HIGHEST_SWEPT_STEP - LOWEST_SWEPT_STEP + 1
  return Array.from({ length: count }, (_, index) => ({
    scale: (LOWEST_SWEPT_STEP + index) / SCALE_STEPS_PER_UNIT,
  }))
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
