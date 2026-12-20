import { describe, expect, it } from 'vitest'
import { createChimney, createOpening } from '../model/factories'
import type { Chimney, Floor, Point, Project, RoomRecord } from '../model/types'
import { deriveRooms } from '../topology/rooms'
import { floorWithWalls, projectOf, rectangleWalls, roomAt } from './room-cut-test-support'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const TOP = 'floor-top'
const FLOOR_IDS = [GROUND, UPPER, TOP]
const UPPER_ELEVATION_MM = 3000
const TOP_ELEVATION_MM = 6000
const ROOM_SIZE_MM = 4000
const SQUARE_ROOM = { width: ROOM_SIZE_MM, depth: ROOM_SIZE_MM }
const EAST_ROOM_X_MM = 10_000
const STACK_AT: Point = { x: 2000, y: 2000 }
const STACK_MOVED_TO: Point = { x: 1500, y: 2400 }
const WIDER_STACK_MM = 900
const TURN_RADIANS = Math.PI / 6
const STACK_WIDTH_MM = 610
const STACK_DEPTH_MM = 400
const THICKER_WALL_MM = 200
const RECORD_ID = 'parlor'
const WEST_PROBE: Point = { x: 500, y: 500 }
const EAST_PROBE: Point = { x: EAST_ROOM_X_MM + 500, y: 500 }

function floorOf(id: string, elevation: number): Floor {
  return floorWithWalls(id, elevation, [
    ...rectangleWalls(`${id}-west`, { x: 0, y: 0 }, SQUARE_ROOM),
    ...rectangleWalls(`${id}-east`, { x: EAST_ROOM_X_MM, y: 0 }, SQUARE_ROOM),
  ])
}

function stack(overrides: Partial<Chimney> = {}): Chimney {
  return {
    ...createChimney({
      id: 'stack',
      position: STACK_AT,
      width: STACK_WIDTH_MM,
      depth: STACK_DEPTH_MM,
      baseFloorId: GROUND,
    }),
    ...overrides,
  }
}

const FLOORS = [
  floorOf(GROUND, 0),
  floorOf(UPPER, UPPER_ELEVATION_MM),
  floorOf(TOP, TOP_ELEVATION_MM),
]

/** The house with these stacks; every call shares the floor objects, as an edit of the stacks does. */
function houseWith(chimneys: readonly Chimney[]): Project {
  return projectOf(FLOORS, chimneys)
}

function withGround(project: Project, change: (ground: Floor) => Floor): Project {
  const [ground, ...others] = project.floors
  return { ...project, floors: [change(ground!), ...others] }
}

function westRooms(graph: SceneGraph): RoomSceneNode[] {
  return FLOOR_IDS.map((floorId) => roomAt(graph, floorId, WEST_PROBE))
}

function eastRooms(graph: SceneGraph): RoomSceneNode[] {
  return FLOOR_IDS.map((floorId) => roomAt(graph, floorId, EAST_PROBE))
}

function expectSameObjects(
  actual: readonly RoomSceneNode[],
  expected: readonly RoomSceneNode[],
): void {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((room, index) => expect(room).toBe(expected[index]))
}

function warmDeriver(project: Project) {
  const { derive } = createSceneGraphDeriver()
  return { derive, before: derive(project) }
}

describe('a warm createSceneGraphDeriver when a chimney stack is added', () => {
  it('cuts the room on each floor the stack crosses and agrees with the pure projection', () => {
    const { derive, before } = warmDeriver(houseWith([]))
    const withStack = houseWith([stack()])

    const after = derive(withStack)

    expect(after).toStrictEqual(deriveSceneGraph(withStack))
    expect(westRooms(after).map((room) => room.cut !== undefined)).toEqual([true, true, true])
    expectSameObjects(eastRooms(after), eastRooms(before))
  })
})

describe('a warm createSceneGraphDeriver when a chimney stack moves, turns, or resizes', () => {
  it('changes the cut and keeps the area when the stack moves within the room', () => {
    const { derive, before } = warmDeriver(houseWith([stack()]))
    const moved = houseWith([stack({ position: STACK_MOVED_TO })])

    const after = derive(moved)

    expect(after).toStrictEqual(deriveSceneGraph(moved))
    westRooms(after).forEach((room, index) => {
      expect(room.cut).not.toEqual(westRooms(before)[index]!.cut)
      expect(room.area).toBe(westRooms(before)[index]!.area)
    })
  })

  it('agrees with the pure projection when the stack is resized', () => {
    const { derive } = warmDeriver(houseWith([stack()]))
    const wider = houseWith([stack({ width: WIDER_STACK_MM })])

    expect(derive(wider)).toStrictEqual(deriveSceneGraph(wider))
  })

  it('agrees with the pure projection when the stack is turned', () => {
    const { derive } = warmDeriver(houseWith([stack()]))
    const turned = houseWith([stack({ rotation: TURN_RADIANS })])

    expect(derive(turned)).toStrictEqual(deriveSceneGraph(turned))
  })

  it('keeps the object of a room that no stack overlaps while a stack in another room moves', () => {
    const { derive, before } = warmDeriver(houseWith([stack()]))

    const after = derive(houseWith([stack({ position: STACK_MOVED_TO })]))

    expectSameObjects(eastRooms(after), eastRooms(before))
  })
})

describe('a warm createSceneGraphDeriver when the base floor of the stack changes', () => {
  it('restores the room of the old base floor and cuts the room of the new one', () => {
    const { derive, before } = warmDeriver(houseWith([stack()]))
    const rebased = houseWith([stack({ baseFloorId: UPPER })])

    const after = derive(rebased)

    expect(after).toStrictEqual(deriveSceneGraph(rebased))
    expect(westRooms(after).map((room) => 'cut' in room)).toEqual([false, true, true])
    expect(westRooms(after)[0]!.area).toBeGreaterThan(westRooms(before)[0]!.area)
    expectSameObjects(eastRooms(after), eastRooms(before))
  })
})

describe('a warm createSceneGraphDeriver when the stack is removed', () => {
  it('gives each room its full area and no cut key', () => {
    const { derive } = warmDeriver(houseWith([stack()]))
    const removed = houseWith([])

    const after = derive(removed)

    expect(after).toStrictEqual(deriveSceneGraph(removed))
    expect(after.rooms.some((room) => 'cut' in room)).toBe(false)
  })
})

describe('a warm createSceneGraphDeriver when a wall of the ground floor changes', () => {
  it('agrees with the pure projection and keeps the rooms of the other floors', () => {
    const { derive, before } = warmDeriver(houseWith([stack()]))
    const thicker = withGround(houseWith([stack()]), (ground) => ({
      ...ground,
      walls: ground.walls.map((wall) =>
        wall.id === `${GROUND}-west-0` ? { ...wall, thickness: THICKER_WALL_MM } : wall,
      ),
    }))

    const after = derive(thicker)

    expect(after).toStrictEqual(deriveSceneGraph(thicker))
    for (const floorId of [UPPER, TOP]) {
      expectSameObjects(
        after.rooms.filter((room) => room.floorId === floorId),
        before.rooms.filter((room) => room.floorId === floorId),
      )
    }
  })
})

describe('a warm createSceneGraphDeriver when the record of a cut room is renamed', () => {
  function projectWithRecord(name: string): Project {
    const project = houseWith([stack()])
    const westWalls = project.floors[0]!.walls.filter((wall) =>
      wall.id.startsWith('floor-ground-west'),
    )
    const [room] = deriveRooms(westWalls)
    const record: RoomRecord = {
      id: RECORD_ID,
      floorId: GROUND,
      boundary: room!.wallIds.map((wallId) => ({ wallId })),
      name,
    }
    return { ...project, roomRecords: [record] }
  }

  it('renames the room and keeps an equal cut', () => {
    const { derive, before } = warmDeriver(projectWithRecord('Parlor'))
    const renamed = projectWithRecord('Morning room')

    const after = derive(renamed)

    expect(after).toStrictEqual(deriveSceneGraph(renamed))
    expect(roomAt(after, GROUND, WEST_PROBE).name).toBe('Morning room')
    expect(roomAt(after, GROUND, WEST_PROBE).cut).toStrictEqual(
      roomAt(before, GROUND, WEST_PROBE).cut,
    )
    expect(roomAt(after, GROUND, WEST_PROBE).cut).toBeDefined()
  })
})

describe('a warm createSceneGraphDeriver when nothing that shapes a room changes', () => {
  it('returns the same room objects after an opening edit', () => {
    const project = houseWith([stack()])
    const { derive, before } = warmDeriver(project)
    const door = createOpening({
      type: 'single-swing-door',
      hostWallId: `${GROUND}-west-0`,
      position: 1000,
      width: 800,
      id: 'door',
    })

    const after = derive(withGround(project, (ground) => ({ ...ground, openings: [door] })))

    expectSameObjects(after.rooms, before.rooms)
  })

  it('returns the same room objects for the same project and for a copy of it', () => {
    const project = houseWith([stack()])
    const { derive, before } = warmDeriver(project)

    expectSameObjects(derive(project).rooms, before.rooms)
    expectSameObjects(derive({ ...project }).rooms, before.rooms)
  })

  it('returns the same room objects when the same stacks arrive in new objects', () => {
    const { derive, before } = warmDeriver(houseWith([stack()]))
    const copied = houseWith([stack({ position: { ...STACK_AT } })])

    expectSameObjects(derive(copied).rooms, before.rooms)
  })
})
