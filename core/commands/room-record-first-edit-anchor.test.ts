import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { migrateProject } from '../migrations'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { removeElements } from './handlers/element-commands'
import { addWall } from './handlers/wall-commands'
import { dispatcherFor } from './testing/room-record-fixtures'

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

/** The key the old document used: the sorted wall ids of the west room, joined by a bar. */
function westRoomKey(floor: Floor): string {
  const westRoom = deriveFloorPlanGeometry(floor).rooms.find((room) =>
    room.wallIds.includes(WEST_WALL_ID),
  )
  if (westRoom === undefined) throw new Error('expected a room along the west wall')
  return westRoom.wallIds.join('|')
}

/** A document as version 18 stored it: the room's name lives in `roomOverrides`, keyed by walls. */
function migratedDocumentNamingTheWestRoom(): Project {
  const floor = twoRoomFloor()
  const base = createEmptyProject({
    name: 'Row house',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const document = {
    ...base,
    meta: { ...base.meta, schemaVersion: VERSION_EIGHTEEN, schemaRevision: 0 },
    floors: [floor],
    roomOverrides: { [westRoomKey(floor)]: { name: ROOM_NAME } },
  }
  return migrateProject(structuredClone(document))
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
