import { describe, expect, it } from 'vitest'
import { onlyRegion, sortedCorners, squareAround } from '../geometry/testing/region-fixtures'
import type { PlanRegion } from '../geometry/region-difference'
import { createChimney, createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Point, Project } from '../model/types'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const GROUND = 'floor-ground'
const ROOM_WIDTH_MM = 6000
const ROOM_DEPTH_MM = 4000
const WALL_THICKNESS_MM = 114
const STACK_SIZE_MM = 610
const ROOM_CENTER: Point = { x: ROOM_WIDTH_MM / 2, y: ROOM_DEPTH_MM / 2 }
const CLEAR_AREA_MM2 = (ROOM_WIDTH_MM - WALL_THICKNESS_MM) * (ROOM_DEPTH_MM - WALL_THICKNESS_MM)
const AREA_WITH_CENTER_STACK_MM2 = 22_500_896

/** What a room node carries once a stack cuts it: the regions left over, per boundary. */
type CutRoomNode = RoomSceneNode & {
  cut?: {
    plan: readonly PlanRegion[]
    clear: readonly PlanRegion[]
    outer: readonly PlanRegion[]
  }
}

function roomProject(withStack: boolean): Project {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: ROOM_WIDTH_MM, y: 0 },
    { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM },
    { x: 0, y: ROOM_DEPTH_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND, elevation: 0, walls })]
  if (withStack) {
    project.chimneys = [
      createChimney({
        id: 'stack',
        position: ROOM_CENTER,
        width: STACK_SIZE_MM,
        depth: STACK_SIZE_MM,
        baseFloorId: GROUND,
      }),
    ]
  }
  return project
}

function derivations(project: Project): { name: string; rooms: CutRoomNode[] }[] {
  return [
    { name: 'deriveSceneGraph', rooms: deriveSceneGraph(project).rooms },
    { name: 'createSceneGraphDeriver', rooms: createSceneGraphDeriver()(project).rooms },
  ]
}

function onlyRoom(rooms: readonly CutRoomNode[]): CutRoomNode {
  const [room] = rooms
  if (rooms.length !== 1 || room === undefined) {
    throw new Error(`expected exactly one room, got ${rooms.length}`)
  }
  return room
}

function expectOneHoleEqualToTheStack(regions: readonly PlanRegion[]): void {
  const { holes } = onlyRegion(regions)
  expect(holes).toHaveLength(1)
  expect(sortedCorners(holes[0]!)).toEqual(sortedCorners(squareAround(ROOM_CENTER, STACK_SIZE_MM)))
}

describe('a room with a chimney stack inside it', () => {
  it.each(derivations(roomProject(true)))(
    'keeps one cut hole equal to the footprint in the plan, clear, and outer regions ($name)',
    ({ rooms }) => {
      const cut = onlyRoom(rooms).cut

      expect(cut).toBeDefined()
      expectOneHoleEqualToTheStack(cut!.plan)
      expectOneHoleEqualToTheStack(cut!.clear)
      expectOneHoleEqualToTheStack(cut!.outer)
    },
  )

  it.each(derivations(roomProject(true)))(
    'reduces the room area by the footprint ($name)',
    ({ rooms }) => {
      expect(CLEAR_AREA_MM2 - STACK_SIZE_MM * STACK_SIZE_MM).toBe(AREA_WITH_CENTER_STACK_MM2)
      expect(onlyRoom(rooms).area).toBe(AREA_WITH_CENTER_STACK_MM2)
    },
  )

  it.each(derivations(roomProject(true)))(
    'keeps the room id and its wall-derived outlines ($name)',
    ({ rooms }) => {
      const room = onlyRoom(rooms)
      const uncut = onlyRoom(deriveSceneGraph(roomProject(false)).rooms)

      expect(room.id).toBe(uncut.id)
      expect(room.polygon).toEqual(uncut.polygon)
      expect(room.clearPolygon).toEqual(uncut.clearPolygon)
      expect(room.outerPolygon).toEqual(uncut.outerPolygon)
      expect(room.holes).toEqual(uncut.holes)
    },
  )

  it('agrees between the pure and the memoized derivation', () => {
    const [pure, memoized] = derivations(roomProject(true))

    expect(memoized!.rooms).toEqual(pure!.rooms)
  })
})

describe('a room with no chimney stack', () => {
  it.each(derivations(roomProject(false)))(
    'carries no cut key and its clear area ($name)',
    ({ rooms }) => {
      const room = onlyRoom(rooms)

      expect('cut' in room).toBe(false)
      expect(room.area).toBe(CLEAR_AREA_MM2)
    },
  )
})
