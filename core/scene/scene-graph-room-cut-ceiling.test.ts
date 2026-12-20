import { describe, expect, it } from 'vitest'
import { onlyRegion, sortedCorners, squareAround } from '../geometry/testing/region-fixtures'
import { polygonArea } from '../geometry/polygon'
import { regionsArea } from '../geometry/region-difference'
import type { Chimney, Floor, Point, Project } from '../model/types'
import { sampleRoof } from '../roof/roof-samples-test-support'
import { chimneyKind } from './chimney-kind'
import { nodesOf } from './nodes-of'
import {
  GROUND,
  STACK_SIZE_MM,
  WIDE_ROOM,
  ceilingRegionsOf,
  floorWithWalls,
  graphsOf,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
  stackEndingAt,
  withRoomCeiling,
} from './room-cut-test-support'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const UPPER = 'floor-upper'
const TOP = 'floor-top'
const UPPER_ELEVATION_MM = 3000
const TOP_ELEVATION_MM = 6000
const ROOM_CENTER: Point = { x: 3000, y: 2000 }
const WEST_STACK: Point = { x: 2000, y: 2000 }
const EAST_STACK: Point = { x: 4000, y: 2000 }
const STACK_AREA_MM2 = STACK_SIZE_MM * STACK_SIZE_MM
const CLEAR_AREA_MM2 = 5886 * 3886
const TALLER_CEILING_MM = 3600
const SHORTER_CEILING_MM = 3000
const SHORT_STACK_MM = -914
const NO_HEIGHT_ABOVE_CEILING_MM = 0
const STACK_ENDING_IN_UPPER_FLOOR_MM = -4500
const ROOF_CEILING_MM = 5500
const STEEP_PITCH = 0.75
const GENTLE_PITCH = 0.5
const RIDGE_CENTER: Point = { x: 5000, y: 3000 }
const ROOF_ROOM_SIZE = { width: 10_000, depth: 6000 }
const RAISED_DEFAULT_CEILING_MM = 6000

function wideHouse(stacks: readonly Chimney[], ceilingHeight?: number): Project {
  const walls = rectangleWalls(GROUND, { x: 0, y: 0 }, WIDE_ROOM)
  const project = projectOf([floorWithWalls(GROUND, 0, walls)], stacks)
  return ceilingHeight === undefined ? project : withRoomCeiling(project, GROUND, ceilingHeight)
}

function roomOf(graph: SceneGraph, floorId = GROUND): RoomSceneNode {
  return roomAt(graph, floorId, ROOM_CENTER)
}

function expectCeilingWhole(room: RoomSceneNode): void {
  const ceiling = ceilingRegionsOf(room)

  expect(onlyRegion(ceiling).holes).toEqual([])
  expect(regionsArea(ceiling)).toBeCloseTo(Math.abs(polygonArea(room.clearPolygon)), 6)
}

function expectCeilingOpenAt(room: RoomSceneNode, footprint: Point): void {
  const ceiling = ceilingRegionsOf(room)
  const { holes } = onlyRegion(ceiling)

  expect(holes).toHaveLength(1)
  expect(sortedCorners(holes[0]!)).toEqual(sortedCorners(squareAround(footprint, STACK_SIZE_MM)))
  expect(regionsArea(ceiling)).toBeCloseTo(
    Math.abs(polygonArea(room.clearPolygon)) - STACK_AREA_MM2,
    6,
  )
}

describe('the ceiling of a room that a stack ends below', () => {
  it.each(graphsOf(wideHouse([stackAt(ROOM_CENTER)], TALLER_CEILING_MM)))(
    'stays whole while the floor, plan, and area keep the cut ($name)',
    ({ graph }) => {
      const room = roomOf(graph)
      const [stack] = nodesOf(graph, chimneyKind)

      expect(room.ceilingHeight).toBe(TALLER_CEILING_MM)
      expect(stack!.top).toBeLessThan(TALLER_CEILING_MM)
      expectCeilingWhole(room)
      expect(onlyRegion(room.cut!.clear).holes).toHaveLength(1)
      expect(onlyRegion(room.cut!.outer).holes).toHaveLength(1)
      expect(onlyRegion(room.cut!.plan).holes).toHaveLength(1)
      expect(room.area).toBe(CLEAR_AREA_MM2 - STACK_AREA_MM2)
    },
  )
})

describe('the ceiling of a room that a stack goes through', () => {
  it.each(graphsOf(wideHouse([stackAt(ROOM_CENTER)], SHORTER_CEILING_MM)))(
    'opens where the stack stands, at a lower ceiling than its top ($name)',
    ({ graph }) => {
      const room = roomOf(graph)
      const [stack] = nodesOf(graph, chimneyKind)

      expect(room.ceilingHeight).toBe(SHORTER_CEILING_MM)
      expect(stack!.top).toBeGreaterThan(SHORTER_CEILING_MM)
      expectCeilingOpenAt(room, ROOM_CENTER)
      expect(room.area).toBe(CLEAR_AREA_MM2 - STACK_AREA_MM2)
    },
  )

  it.each(graphsOf(wideHouse([stackAt(ROOM_CENTER)])))(
    'opens where the stack stands, at the default ceiling ($name)',
    ({ graph }) => {
      expectCeilingOpenAt(roomOf(graph), ROOM_CENTER)
    },
  )
})

describe('the ceiling of a room whose ceiling is as high as the top of a stack', () => {
  it.each(graphsOf(wideHouse([stackEndingAt('stack', ROOM_CENTER, NO_HEIGHT_ABOVE_CEILING_MM)])))(
    'stays whole while the cut keeps the stack ($name)',
    ({ graph }) => {
      const room = roomOf(graph)
      const [stack] = nodesOf(graph, chimneyKind)

      expect(stack!.top).toBe(room.ceilingHeight)
      expectCeilingWhole(room)
      expect(onlyRegion(room.cut!.clear).holes).toHaveLength(1)
      expect(room.area).toBe(CLEAR_AREA_MM2 - STACK_AREA_MM2)
    },
  )
})

describe('the ceiling of a room with a tall stack and a short one', () => {
  const house = wideHouse([
    stackEndingAt('tall', WEST_STACK, 914),
    stackEndingAt('short', EAST_STACK, SHORT_STACK_MM),
  ])

  it.each(graphsOf(house))('opens only where the tall stack stands ($name)', ({ graph }) => {
    const room = roomOf(graph)
    const tops = new Map(nodesOf(graph, chimneyKind).map((node) => [node.chimneyId, node.top]))

    expect(tops.get('short')).toBeLessThan(room.ceilingHeight!)
    expect(tops.get('tall')).toBeGreaterThan(room.ceilingHeight!)
    expectCeilingOpenAt(room, WEST_STACK)
  })

  it.each(graphsOf(house))(
    'keeps both stacks in the floor, plan, and area ($name)',
    ({ graph }) => {
      const room = roomOf(graph)

      expect(onlyRegion(room.cut!.clear).holes).toHaveLength(2)
      expect(onlyRegion(room.cut!.outer).holes).toHaveLength(2)
      expect(onlyRegion(room.cut!.plan).holes).toHaveLength(2)
      expect(room.area).toBe(CLEAR_AREA_MM2 - 2 * STACK_AREA_MM2)
    },
  )
})

describe('the ceilings of the floors that a stack crosses and ends in', () => {
  const floorOf = (id: string, elevation: number): Floor =>
    floorWithWalls(id, elevation, rectangleWalls(id, { x: 0, y: 0 }, WIDE_ROOM))
  const house = projectOf(
    [floorOf(GROUND, 0), floorOf(UPPER, UPPER_ELEVATION_MM), floorOf(TOP, TOP_ELEVATION_MM)],
    [stackEndingAt('stack', ROOM_CENTER, STACK_ENDING_IN_UPPER_FLOOR_MM)],
  )

  it.each(graphsOf(house))(
    'opens the floor it passes through and not the floor it ends in ($name)',
    ({ graph }) => {
      const ground = roomOf(graph, GROUND)
      const upper = roomOf(graph, UPPER)
      const segments = nodesOf(graph, chimneyKind)

      expect(segments.map((segment) => segment.floorId)).toEqual([GROUND, UPPER])
      expect(segments[0]!.top).toBeGreaterThan(ground.ceilingHeight!)
      expect(segments[1]!.top).toBeLessThan(upper.ceilingHeight!)
      expectCeilingOpenAt(ground, ROOM_CENTER)
      expectCeilingWhole(upper)
      expect(onlyRegion(upper.cut!.clear).holes).toHaveLength(1)
      expect('cut' in roomOf(graph, TOP)).toBe(false)
    },
  )
})

function roofedHouse(pitch: number, ceilingHeight?: number): Project {
  const floor = floorWithWalls(GROUND, 0, rectangleWalls(GROUND, { x: 0, y: 0 }, ROOF_ROOM_SIZE))
  const roofed: Floor = { ...floor, roofs: [sampleRoof({}, { pitch })] }
  const project = projectOf([roofed], [{ ...stackAt(RIDGE_CENTER), heightAboveRoof: 914 }])
  return ceilingHeight === undefined ? project : withRoomCeiling(project, GROUND, ceilingHeight)
}

function withDefaultCeiling(project: Project, height: number): Project {
  return {
    ...project,
    floors: project.floors.map((floor) => ({ ...floor, defaultCeilingHeight: height })),
  }
}

function roofRoom(graph: SceneGraph): RoomSceneNode {
  return roomAt(graph, GROUND, RIDGE_CENTER)
}

const RIDGE_TOP_MM = 4200 + 914
const STEEP_RIDGE_TOP_MM = 4950 + 914

describe('the ceiling of a room under a roof that the stack rises through', () => {
  it.each(graphsOf(roofedHouse(GENTLE_PITCH, ROOF_CEILING_MM)))(
    'stays whole when the roof leaves the top of the stack below it ($name)',
    ({ graph }) => {
      expect(nodesOf(graph, chimneyKind)[0]!.top).toBe(RIDGE_TOP_MM)
      expectCeilingWhole(roofRoom(graph))
    },
  )

  it.each(graphsOf(roofedHouse(STEEP_PITCH, ROOF_CEILING_MM)))(
    'opens when a steeper roof lifts the top of the stack above it ($name)',
    ({ graph }) => {
      const room = roofRoom(graph)

      expect(nodesOf(graph, chimneyKind)[0]!.top).toBe(STEEP_RIDGE_TOP_MM)
      expect(onlyRegion(ceilingRegionsOf(room)).holes).toHaveLength(1)
      expect(regionsArea(ceilingRegionsOf(room))).toBeCloseTo(
        Math.abs(polygonArea(room.clearPolygon)) - STACK_AREA_MM2,
        6,
      )
    },
  )
})

function expectSameAsCold(derived: SceneGraph, project: Project): void {
  expect(derived).toStrictEqual(deriveSceneGraph(project))
}

describe('one session scene graph deriver when an edit moves the top of a stack across the ceiling', () => {
  it('opens the ceiling after a roof edit that raises the stack, as a cold derivation does', () => {
    const { derive } = createSceneGraphDeriver()
    derive(roofedHouse(GENTLE_PITCH, ROOF_CEILING_MM))
    const steeper = roofedHouse(STEEP_PITCH, ROOF_CEILING_MM)

    const after = derive(steeper)

    expectSameAsCold(after, steeper)
    expect(onlyRegion(ceilingRegionsOf(roofRoom(after))).holes).toHaveLength(1)
  })

  it('closes the ceiling after a roof edit that lowers the stack, as a cold derivation does', () => {
    const { derive } = createSceneGraphDeriver()
    derive(roofedHouse(STEEP_PITCH, ROOF_CEILING_MM))
    const gentler = roofedHouse(GENTLE_PITCH, ROOF_CEILING_MM)

    const after = derive(gentler)

    expectSameAsCold(after, gentler)
    expectCeilingWhole(roofRoom(after))
  })

  it('opens the ceiling after the ceiling height of the room is lowered, as a cold derivation does', () => {
    const { derive } = createSceneGraphDeriver()
    derive(wideHouse([stackAt(ROOM_CENTER)], TALLER_CEILING_MM))
    const lowered = wideHouse([stackAt(ROOM_CENTER)], SHORTER_CEILING_MM)

    const after = derive(lowered)

    expectSameAsCold(after, lowered)
    expectCeilingOpenAt(roomOf(after), ROOM_CENTER)
  })

  it('closes the ceiling after the ceiling height of the room is raised, as a cold derivation does', () => {
    const { derive } = createSceneGraphDeriver()
    derive(wideHouse([stackAt(ROOM_CENTER)], SHORTER_CEILING_MM))
    const raised = wideHouse([stackAt(ROOM_CENTER)], TALLER_CEILING_MM)

    const after = derive(raised)

    expectSameAsCold(after, raised)
    expectCeilingWhole(roomOf(after))
  })

  it('closes the ceiling after the default ceiling height of the floor rises above the roofed stack', () => {
    const { derive } = createSceneGraphDeriver()
    const lowDefault = roofedHouse(GENTLE_PITCH)
    const highDefault = withDefaultCeiling(lowDefault, RAISED_DEFAULT_CEILING_MM)
    expect(onlyRegion(ceilingRegionsOf(roofRoom(derive(lowDefault)))).holes).toHaveLength(1)

    const after = derive(highDefault)

    expectSameAsCold(after, highDefault)
    expect(nodesOf(after, chimneyKind)[0]!.top).toBeLessThan(RAISED_DEFAULT_CEILING_MM)
    expectCeilingWhole(roofRoom(after))
  })
})
