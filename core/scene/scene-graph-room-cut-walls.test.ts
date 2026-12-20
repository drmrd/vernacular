import { describe, expect, it } from 'vitest'
import { onlyRegion, sortedCorners, squareAround } from '../geometry/testing/region-fixtures'
import { polygonArea } from '../geometry/polygon'
import { regionsArea } from '../geometry/region-difference'
import { createChimney } from '../model/factories'
import type { Point } from '../model/types'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode } from './scene-graph'
import {
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
} from './room-cut-test-support'

const GROUND = 'floor-ground'
const STACK_SIZE_MM = 610
const HALF_STACK_MM = STACK_SIZE_MM / 2
const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const CLEAR_AREA_MM2 = 22_872_996
const WALL_HALF_THICKNESS_MM = 57
const INNER_FACE_Y_MM = ROOM_DEPTH_MM - WALL_HALF_THICKNESS_MM
const INSIDE_THE_ROOM: Point = { x: 1000, y: 1000 }

function projectWithStackAt(position: Point) {
  const walls = rectangleWalls(
    'wall',
    { x: 0, y: 0 },
    { width: ROOM_WIDTH_MM, depth: ROOM_DEPTH_MM },
  )
  return projectOf(
    [floorWithWalls(GROUND, 0, walls)],
    [createChimney({ id: 'stack', position, baseFloorId: GROUND })],
  )
}

function uncutRoom(): RoomSceneNode {
  const project = { ...projectWithStackAt({ x: 0, y: 0 }), chimneys: [] }
  return roomAt(deriveSceneGraph(project), GROUND, INSIDE_THE_ROOM)
}

function maxY(outline: readonly Point[]): number {
  return Math.max(...outline.map((corner) => corner.y))
}

/** The corners of `outline` once a box of the stack's width is cut into its top edge down to `notchFloorY`. */
function cornersNotchedFromTop(outline: readonly Point[], centerX: number, notchFloorY: number) {
  const topY = maxY(outline)
  const [west, east] = [centerX - HALF_STACK_MM, centerX + HALF_STACK_MM]
  return sortedCorners([
    ...outline.filter((corner) => corner.y !== topY || corner.x < west || corner.x > east),
    { x: west, y: topY },
    { x: east, y: topY },
    { x: west, y: notchFloorY },
    { x: east, y: notchFloorY },
  ])
}

describe('a chimney stack across the north wall of a room', () => {
  const crossing = projectWithStackAt({ x: 3000, y: ROOM_DEPTH_MM })

  it.each(graphsOf(crossing))(
    'notches the plan, clear, and outer regions with no hole ($name)',
    ({ graph }) => {
      const room = roomAt(graph, GROUND, INSIDE_THE_ROOM)
      const uncut = uncutRoom()
      const stackSouthY = ROOM_DEPTH_MM - HALF_STACK_MM

      const plan = onlyRegion(room.cut!.plan)
      const clear = onlyRegion(room.cut!.clear)
      const outer = onlyRegion(room.cut!.outer)

      expect([plan.holes, clear.holes, outer.holes]).toEqual([[], [], []])
      expect(sortedCorners(plan.outline)).toEqual(
        cornersNotchedFromTop(uncut.polygon, 3000, stackSouthY),
      )
      expect(sortedCorners(clear.outline)).toEqual(
        cornersNotchedFromTop(uncut.clearPolygon, 3000, stackSouthY),
      )
      expect(sortedCorners(outer.outline)).toEqual(
        cornersNotchedFromTop(uncut.outerPolygon!, 3000, stackSouthY),
      )
    },
  )

  it.each(graphsOf(crossing))(
    'keeps the room id and takes only the part of the stack inside the clear outline from the area ($name)',
    ({ graph }) => {
      const room = roomAt(graph, GROUND, INSIDE_THE_ROOM)
      const clearOverlapMm2 = STACK_SIZE_MM * (INNER_FACE_Y_MM - (ROOM_DEPTH_MM - HALF_STACK_MM))

      expect(room.id).toBe(uncutRoom().id)
      expect(room.area).toBe(22_721_716)
      expect(CLEAR_AREA_MM2 - clearOverlapMm2).toBe(22_721_716)
      expect(regionsArea(room.cut!.clear)).toBe(room.area)
    },
  )
})

describe('a chimney stack flush against the inner face of a wall', () => {
  const flush = projectWithStackAt({ x: 3000, y: INNER_FACE_Y_MM - HALF_STACK_MM })

  it.each(graphsOf(flush))(
    'notches the clear region with no sliver and leaves a hole in the plan and outer regions ($name)',
    ({ graph }) => {
      const room = roomAt(graph, GROUND, INSIDE_THE_ROOM)
      const uncut = uncutRoom()
      const footprint = sortedCorners(
        squareAround({ x: 3000, y: INNER_FACE_Y_MM - HALF_STACK_MM }, STACK_SIZE_MM),
      )

      const clear = onlyRegion(room.cut!.clear)
      const plan = onlyRegion(room.cut!.plan)
      const outer = onlyRegion(room.cut!.outer)

      expect(clear.holes).toEqual([])
      expect(sortedCorners(clear.outline)).toEqual(
        cornersNotchedFromTop(uncut.clearPolygon, 3000, INNER_FACE_Y_MM - STACK_SIZE_MM),
      )
      expect(plan.holes.map(sortedCorners)).toEqual([footprint])
      expect(outer.holes.map(sortedCorners)).toEqual([footprint])
    },
  )

  it.each(graphsOf(flush))('takes the whole stack from the area ($name)', ({ graph }) => {
    const room = roomAt(graph, GROUND, INSIDE_THE_ROOM)

    expect(room.area).toBe(22_500_896)
    expect(regionsArea(room.cut!.clear)).toBe(room.area)
  })
})

describe('a chimney stack that stands only in the wall band outside the clear outline', () => {
  const inTheBand = projectWithStackAt({ x: 3000, y: 4300 })

  it.each(graphsOf(inTheBand))(
    'leaves the area and the clear region as they were ($name)',
    ({ graph }) => {
      const room = roomAt(graph, GROUND, INSIDE_THE_ROOM)
      const uncut = uncutRoom()

      const clear = onlyRegion(room.cut!.clear)

      expect(room.area).toBe(CLEAR_AREA_MM2)
      expect(clear.holes).toEqual([])
      expect(sortedCorners(clear.outline)).toEqual(sortedCorners(uncut.clearPolygon))
      expect(regionsArea(room.cut!.clear)).toBe(polygonArea(uncut.clearPolygon))
    },
  )
})

describe('a chimney stack across the width of a narrow room', () => {
  const NARROW_WIDTH_MM = 1114
  const CLEAR_WIDTH_MM = 1000
  const STACK_WIDTH_MM = 1200
  const centerY = ROOM_DEPTH_MM / 2
  const walls = rectangleWalls(
    'narrow',
    { x: 0, y: 0 },
    { width: NARROW_WIDTH_MM, depth: ROOM_DEPTH_MM },
  )
  const floor = floorWithWalls(GROUND, 0, walls)
  const divided = projectOf(
    [floor],
    [
      createChimney({
        id: 'stack',
        position: { x: NARROW_WIDTH_MM / 2, y: centerY },
        width: STACK_WIDTH_MM,
        depth: STACK_SIZE_MM,
        baseFloorId: GROUND,
      }),
    ],
  )
  const undivided = projectOf([floor])

  it.each(graphsOf(divided))(
    'leaves one room with two plan pieces and two clear pieces ($name)',
    ({ graph }) => {
      const [room] = graph.rooms

      expect(graph.rooms).toHaveLength(1)
      expect(room!.id).toBe(deriveSceneGraph(undivided).rooms[0]!.id)
      expect(room!.cut!.plan).toHaveLength(2)
      expect(room!.cut!.clear).toHaveLength(2)
    },
  )

  it.each(graphsOf(divided))(
    'adds the two clear pieces together for the area ($name)',
    ({ graph }) => {
      const [room] = graph.rooms
      const halfDepthMm = (ROOM_DEPTH_MM - STACK_SIZE_MM) / 2 - WALL_HALF_THICKNESS_MM
      const pieceAreas = room!.cut!.clear.map((piece) => regionsArea([piece]))

      expect(pieceAreas).toEqual([CLEAR_WIDTH_MM * halfDepthMm, CLEAR_WIDTH_MM * halfDepthMm])
      expect(room!.area).toBe(pieceAreas[0]! + pieceAreas[1]!)
      expect(room!.area).toBe(3_276_000)
    },
  )
})
