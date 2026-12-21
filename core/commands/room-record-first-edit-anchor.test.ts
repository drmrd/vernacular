import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { migrateProject } from '../migrations'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project, RoomOverride } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { CommandRegistry } from './command-registry'
import { Dispatcher } from './dispatcher'
import { removeElements } from './handlers/element-commands'
import { addWall } from './handlers/wall-commands'
import { withRoomRecordBinding } from './room-record-binding'
import {
  GROUND_FLOOR_ID,
  PARTITION_END,
  PARTITION_START,
  UPPER_FLOOR_ID,
  dispatcherFor,
  drawPartition,
  loopFloor,
  twoLoopsWithOneRecord,
} from './testing/room-record-fixtures'
import { wallNetworkBuildCount } from '../index'

const DRAW_AND_COPY_RECORDS = 'draw-partition-and-copy-records'

interface CopyingCommands {
  [DRAW_AND_COPY_RECORDS]: undefined
}

const VERSION_EIGHTEEN = 18
const FLOOR_ID = 'row'
const ROW_WIDTH_MM = 6000
const DEPTH_MM = 3000
const PARTITION_X = 3000
const ROOM_NAME = 'Pantry'
const WEST_WALL_ID = `${FLOOR_ID}-west`
const SOUTH_WALL_ID = `${FLOOR_ID}-south`
const NORTH_WALL_ID = `${FLOOR_ID}-north`
const EAST_WALL_ID = `${FLOOR_ID}-east`
const EAST_SOUTH_WALL_ID = `${FLOOR_ID}-east-south`
const EAST_NORTH_WALL_ID = `${FLOOR_ID}-east-north`
const PARTITION_WALL_ID = `${FLOOR_ID}-partition`

const southWest = { x: 0, y: 0 }
const southMiddle = { x: PARTITION_X, y: 0 }
const southEast = { x: ROW_WIDTH_MM, y: 0 }
const northEast = { x: ROW_WIDTH_MM, y: DEPTH_MM }
const northMiddle = { x: PARTITION_X, y: DEPTH_MM }
const northWest = { x: 0, y: DEPTH_MM }
const WEST_ROOM_POINT = { x: 1500, y: 1500 }
const EAST_ROOM_POINT = { x: 4500, y: 1500 }

/** Two rooms side by side with no wall in common but the partition; the west one is named. */
function twoRoomFloor(): Floor {
  return createFloor(FLOOR_ID, {
    id: FLOOR_ID,
    walls: [
      createWall(southWest, southMiddle, { id: SOUTH_WALL_ID }),
      createWall(southMiddle, southEast, { id: EAST_SOUTH_WALL_ID }),
      createWall(southEast, northEast, { id: EAST_WALL_ID }),
      createWall(northEast, northMiddle, { id: EAST_NORTH_WALL_ID }),
      createWall(northMiddle, northWest, { id: NORTH_WALL_ID }),
      createWall(northWest, southWest, { id: WEST_WALL_ID }),
      createWall(southMiddle, northMiddle, { id: PARTITION_WALL_ID }),
    ],
  })
}

/** The key the old document used: the sorted wall ids of the room along a wall, joined by a bar. */
function roomKeyAlong(floor: Floor, wallId: string): string {
  const room = deriveFloorPlanGeometry(floor).rooms.find((candidate) =>
    candidate.wallIds.includes(wallId),
  )
  if (room === undefined) throw new Error(`expected a room along wall ${wallId}`)
  return room.wallIds.join('|')
}

/** A document as version 18 stored it: room names live in `roomOverrides`, keyed by walls. */
function migratedDocument(floors: Floor[], roomOverrides: Record<string, RoomOverride>): Project {
  const base = createEmptyProject({
    name: 'Row house',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const document = {
    ...base,
    meta: { ...base.meta, schemaVersion: VERSION_EIGHTEEN, schemaRevision: 0 },
    floors,
    roomOverrides,
  }
  return migrateProject(structuredClone(document))
}

function migratedDocumentNamingTheWestRoom(otherFloors: Floor[] = []): Project {
  const floor = twoRoomFloor()
  return migratedDocument([floor, ...otherFloors], {
    [roomKeyAlong(floor, WEST_WALL_ID)]: { name: ROOM_NAME },
  })
}

/** Two loop floors, each with a named room, as version 18 stored them. */
function migratedDocumentNamingBothLoops(): Project {
  const ground = loopFloor(GROUND_FLOOR_ID)
  const upper = loopFloor(UPPER_FLOOR_ID)
  return migratedDocument([ground, upper], {
    [roomKeyAlong(ground, `${GROUND_FLOOR_ID}-west`)]: { name: 'Hall' },
    [roomKeyAlong(upper, `${UPPER_FLOOR_ID}-west`)]: { name: 'Landing' },
  })
}

function derivedRoomNames(project: Project): (string | undefined)[] {
  return project.floors.flatMap((floor) =>
    deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms.map(({ name }) => name),
  )
}

function nameOfRoomHolding(project: Project, point: Point): string | undefined {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('expected a floor')
  const rooms = deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms
  return rooms.find((room) => pointInPolygon(point, room.clearPolygon))?.name
}

describe('room records of a migrated document at its first edit', () => {
  it('keeps the name on the new room when the first edit deletes and redraws every wall of the room', () => {
    const project = migratedDocumentNamingTheWestRoom()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(
      removeElements(
        [SOUTH_WALL_ID, PARTITION_WALL_ID, NORTH_WALL_ID, WEST_WALL_ID].map((id) => ({
          kind: 'wall',
          id,
        })),
      ),
    )
    dispatcher.dispatch(addWall(FLOOR_ID, southWest, southMiddle))
    dispatcher.dispatch(addWall(FLOOR_ID, southMiddle, northMiddle))
    dispatcher.dispatch(addWall(FLOOR_ID, northMiddle, northWest))
    dispatcher.dispatch(addWall(FLOOR_ID, northWest, southWest))

    expect(nameOfRoomHolding(project, WEST_ROOM_POINT)).toBe(ROOM_NAME)
    expect(nameOfRoomHolding(project, EAST_ROOM_POINT)).toBeUndefined()
  })

  it('names no neighbor when the first edit deletes the outside wall of the named room', () => {
    const project = migratedDocumentNamingTheWestRoom()

    dispatcherFor(project).dispatch(removeElements([{ kind: 'wall', id: WEST_WALL_ID }]))

    expect(nameOfRoomHolding(project, EAST_ROOM_POINT)).toBeUndefined()
    expect(derivedRoomNames(project)).not.toContain(ROOM_NAME)
  })
})

describe('room records of a migrated document at its first edit, floor by floor', () => {
  it('leaves the records of a floor untouched when the first edit changes another floor', () => {
    const project = migratedDocumentNamingBothLoops()
    const upperRecords = (project.roomRecords ?? []).filter(
      ({ floorId }) => floorId === UPPER_FLOOR_ID,
    )

    expect(upperRecords).toHaveLength(1)

    dispatcherFor(project).dispatch(drawPartition())

    const upperRecordsAfter = (project.roomRecords ?? []).filter(
      ({ floorId }) => floorId === UPPER_FLOOR_ID,
    )
    expect(upperRecordsAfter).toHaveLength(upperRecords.length)
    upperRecordsAfter.forEach((record, index) => expect(record).toBe(upperRecords[index]))
  })

  it('builds one wall network for a wall edit when every record has its anchor', () => {
    const project = twoLoopsWithOneRecord()
    const buildsBefore = wallNetworkBuildCount()

    dispatcherFor(project).dispatch(drawPartition())

    expect(wallNetworkBuildCount() - buildsBefore).toBe(1)
  })

  it('keeps the name on the named floor when the first edit also deletes a wall of another floor', () => {
    const project = migratedDocumentNamingTheWestRoom([loopFloor(UPPER_FLOOR_ID)])
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(
      removeElements(
        [
          SOUTH_WALL_ID,
          PARTITION_WALL_ID,
          NORTH_WALL_ID,
          WEST_WALL_ID,
          `${UPPER_FLOOR_ID}-south`,
        ].map((id) => ({ kind: 'wall', id })),
      ),
    )
    dispatcher.dispatch(addWall(FLOOR_ID, southWest, southMiddle))
    dispatcher.dispatch(addWall(FLOOR_ID, southMiddle, northMiddle))
    dispatcher.dispatch(addWall(FLOOR_ID, northMiddle, northWest))
    dispatcher.dispatch(addWall(FLOOR_ID, northWest, southWest))

    expect(nameOfRoomHolding(project, WEST_ROOM_POINT)).toBe(ROOM_NAME)
  })

  it('builds one wall network when the only unanchored record sits on a floor the edit left alone', () => {
    const upper = loopFloor(UPPER_FLOOR_ID)
    const project = migratedDocument([loopFloor(GROUND_FLOOR_ID), upper], {
      [roomKeyAlong(upper, `${UPPER_FLOOR_ID}-west`)]: { name: 'Landing' },
    })
    const buildsBefore = wallNetworkBuildCount()

    dispatcherFor(project).dispatch(drawPartition())

    expect(wallNetworkBuildCount() - buildsBefore).toBe(1)
  })

  it('builds one wall network when the edit itself replaces the records of an unanchored floor', () => {
    const ground = loopFloor(GROUND_FLOOR_ID)
    const project = migratedDocument([ground, loopFloor(UPPER_FLOOR_ID)], {
      [roomKeyAlong(ground, `${GROUND_FLOOR_ID}-west`)]: { name: 'Hall' },
    })
    const registry = new CommandRegistry<Project, CopyingCommands>()
    registry.register(
      DRAW_AND_COPY_RECORDS,
      withRoomRecordBinding<undefined>({
        apply(state) {
          state.floors = state.floors.map((floor) =>
            floor.id === GROUND_FLOOR_ID
              ? { ...floor, walls: [...floor.walls, createWall(PARTITION_START, PARTITION_END)] }
              : floor,
          )
          state.roomRecords = [...(state.roomRecords ?? [])]
        },
      }),
    )
    const buildsBefore = wallNetworkBuildCount()

    new Dispatcher(project, registry).dispatch({
      type: DRAW_AND_COPY_RECORDS,
      params: undefined,
      description: 'Draw a partition and copy the records',
    })

    expect(wallNetworkBuildCount() - buildsBefore).toBe(1)
  })

  it('restores the migrated records without anchors when the first edit is undone', () => {
    const project = migratedDocumentNamingBothLoops()
    const recordsBefore = structuredClone(project.roomRecords)
    const dispatcher = dispatcherFor(project)
    expect(recordsBefore?.every((record) => record.anchor === undefined)).toBe(true)

    dispatcher.dispatch(drawPartition())
    dispatcher.undo()

    expect(project.roomRecords).toStrictEqual(recordsBefore)
  })
})
