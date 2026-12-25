import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, type Point, type RoomSceneNode } from '../../core'
import {
  DIVIDER_CENTER,
  DIVIDER_SIZE,
  GROUND,
  NARROW_ROOM,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { drawPlan } from './draw-plan'
import { rectangleRoom, recordingContext } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { DEFAULT_PLAN_SCALE, worldToScreen } from './viewport'

const VIEWPORT = { scale: DEFAULT_PLAN_SCALE, offset: { x: 0, y: 0 } }
const HEX = '#9aa583'
const APART_MM = 6000

/** The rings that the plan of these rooms fills with a style, when the map gives these colors. */
function ringsFilled(
  rooms: RoomSceneNode[],
  roomFillColors: ReadonlyMap<string, string>,
  style: string,
): [number, number][][] {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [],
    rooms,
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set<string>(),
    roomFillColors,
  })
  return recorder.paintedPaths
    .filter((painted) => painted.paint === 'fill' && painted.style === style)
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

function roomCutInTwo(): RoomSceneNode {
  const walls = rectangleWalls('outer', { x: 0, y: 0 }, NARROW_ROOM)
  const stacks = [stackAt(DIVIDER_CENTER, DIVIDER_SIZE)]
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return roomAt(deriveSceneGraph(project), GROUND, { x: 500, y: 500 })
}

describe('drawPlan with a fill color for each room', () => {
  it('fills a room the map holds with its color and another with the palette room fill', () => {
    const colored = rectangleRoom('room:colored')
    const plain = rectangleRoom('room:plain', APART_MM)
    const rooms = [colored, plain]
    const colors = new Map([[colored.id, HEX]])

    expect(ringsFilled(rooms, colors, HEX)).toEqual(onScreen([colored.polygon]))
    expect(ringsFilled(rooms, colors, DEFAULT_PLAN_PALETTE.roomFill)).toEqual(
      onScreen([plain.polygon]),
    )
  })

  it('fills every piece of a room that a chimney cuts with the color of the room', () => {
    const room = roomCutInTwo()
    const pieces = room.cut!.plan.flatMap(({ outline, holes }) => [outline, ...holes])

    const rings = ringsFilled([room], new Map([[room.id, HEX]]), HEX)

    expect(room.cut!.plan).toHaveLength(2)
    expect(rings).toEqual(onScreen(pieces))
  })
})
