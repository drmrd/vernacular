import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import type { Chimney, Point, RoomSceneNode } from '../../core'
import {
  DIVIDER_CENTER,
  DIVIDER_SIZE,
  GROUND,
  NARROW_ROOM,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { DEFAULT_PLAN_SCALE, worldToScreen } from './viewport'

const VIEWPORT = { scale: DEFAULT_PLAN_SCALE, offset: { x: 0, y: 0 } }
const PALETTE = DEFAULT_PLAN_PALETTE

type Pass = 'fill' | 'selection' | 'hover'

interface PassPaint {
  readonly pass: Pass
  readonly label: string
  readonly paint: 'fill' | 'stroke'
  readonly style: string
}

const PASSES: readonly PassPaint[] = [
  { pass: 'fill', label: 'fill', paint: 'fill', style: PALETTE.roomFill },
  { pass: 'selection', label: 'selection stroke', paint: 'stroke', style: PALETTE.selection },
  { pass: 'hover', label: 'hover outline', paint: 'stroke', style: PALETTE.hover },
]

function roomOf(
  walls: ReturnType<typeof rectangleWalls>,
  stacks: Chimney[],
  inside: Point,
): RoomSceneNode {
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return roomAt(deriveSceneGraph(project), GROUND, inside)
}

function drawnRoom(room: RoomSceneNode, pass: Pass) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [],
    rooms: [room],
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set(pass === 'selection' ? [room.id] : []),
    ...(pass === 'hover' && { hoveredId: room.id }),
  })
  return recorder
}

function ringsOfPass(room: RoomSceneNode, { pass, paint, style }: PassPaint): [number, number][][] {
  return drawnRoom(room, pass)
    .paintedPaths.filter((painted) => painted.paint === paint && painted.style === style)
    .flatMap((painted) => painted.rings)
}

function onScreen(rings: readonly (readonly Point[])[]): [number, number][][] {
  return rings.map((ring) =>
    ring.map((point) => {
      const { x, y } = worldToScreen(point, VIEWPORT)
      return [x, y]
    }),
  )
}

/** The rings of the floor that is left: each piece's outline, then its holes, as the cut gives them. */
function ringsOfCut(room: RoomSceneNode): [number, number][][] {
  return onScreen(room.cut!.plan.flatMap(({ outline, holes }) => [outline, ...holes]))
}

describe('drawPlan of a room with a stack through its middle', () => {
  const room = roomOf(
    rectangleWalls('outer', { x: 0, y: 0 }, WIDE_ROOM),
    [stackAt(WIDE_ROOM_CENTER)],
    { x: 500, y: 500 },
  )

  it.each(PASSES)(
    'traces the floor around the stack, with the stack as a hole, for the $label',
    (passPaint) => {
      expect(room.cut!.plan).toHaveLength(1)
      expect(room.cut!.plan[0]!.holes).toHaveLength(1)
      expect(ringsOfPass(room, passPaint)).toEqual(ringsOfCut(room))
    },
  )
})

const WALLS_AROUND_COURT = [
  ...rectangleWalls('outer', { x: 0, y: 0 }, WIDE_ROOM),
  ...rectangleWalls('court', { x: 2000, y: 1000 }, { width: 2000, depth: 2000 }),
]

describe('drawPlan of a room with an interior void and a stack', () => {
  const room = roomOf(WALLS_AROUND_COURT, [stackAt({ x: 1000, y: 3000 })], { x: 500, y: 500 })

  it.each(PASSES)(
    'traces the void and the stack as holes of the floor that is left for the $label',
    (passPaint) => {
      expect(room.holes).toHaveLength(1)
      expect(room.cut!.plan).toHaveLength(1)
      expect(room.cut!.plan[0]!.holes).toHaveLength(2)
      expect(ringsOfPass(room, passPaint)).toEqual(ringsOfCut(room))
    },
  )
})

describe('drawPlan of a room with an interior void that no stack cuts', () => {
  const room = roomOf(WALLS_AROUND_COURT, [], { x: 500, y: 500 })

  it('outlines only the room polygon when hovered, leaving the void without an outline', () => {
    const hover = PASSES.find(({ pass }) => pass === 'hover')!
    expect(room.holes).toHaveLength(1)
    expect(room.cut).toBeUndefined()
    expect(ringsOfPass(room, hover)).toEqual(onScreen([room.polygon]))
  })
})

describe('drawPlan of a room that a stack divides in two', () => {
  const room = roomOf(
    rectangleWalls('outer', { x: 0, y: 0 }, NARROW_ROOM),
    [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)],
    { x: 500, y: 500 },
  )

  it.each(PASSES)('traces both pieces and nothing across the stack for the $label', (passPaint) => {
    expect(room.cut!.plan).toHaveLength(2)
    expect(ringsOfPass(room, passPaint)).toEqual(ringsOfCut(room))
  })
})

describe('drawPlan of a room that a stack covers whole', () => {
  const room = roomOf(
    rectangleWalls('outer', { x: 0, y: 0 }, { width: 4000, depth: 4000 }),
    [stackAt({ x: 2000, y: 2000 }, { width: 4400, depth: 4400 })],
    { x: 2000, y: 2000 },
  )

  it.each(PASSES)('traces no ring for the $label', (passPaint) => {
    expect(room.cut!.plan).toEqual([])
    expect(
      drawnRoom(room, passPaint.pass).paintedPaths.flatMap((painted) => painted.rings),
    ).toEqual([])
  })
})
