import { describe, expect, it } from 'vitest'
import { migrateProject } from '../migrations'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Point, Project, RoomOverride, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import {
  BEDROOM_POINT,
  CLOSET_POINT,
  FLOOR_ID,
  HALL_POINT,
  ISLAND_POINT,
  STUB_ROOM_POINT,
  closetWalls,
  islandWalls,
  roomHolding,
  stubWalls,
} from '../topology/migrated-key-floors-test-support'
import { addWall } from './handlers/wall-commands'
import { dispatcherFor } from './testing/room-record-fixtures'

const VERSION_EIGHTEEN = 18
const EDIT_START: Point = { x: 3000, y: 0 }
const EDIT_END: Point = { x: 3000, y: 600 }

interface NamedSpot {
  readonly at: Point
  readonly name: string
}

interface MigratedFloor {
  readonly label: string
  readonly walls: () => Wall[]
  /** The named rooms, in the order version 18 stored their overrides. */
  readonly named: readonly NamedSpot[]
  /** A point in each room that has no name. */
  readonly unnamed: readonly Point[]
}

const floors: readonly MigratedFloor[] = [
  {
    label: 'a room with a dead-end stub',
    walls: stubWalls,
    named: [{ at: STUB_ROOM_POINT, name: 'Study' }],
    unnamed: [],
  },
  {
    label: 'a named corner closet beside an unnamed room',
    walls: closetWalls,
    named: [{ at: CLOSET_POINT, name: 'Closet' }],
    unnamed: [BEDROOM_POINT],
  },
  {
    label: 'a corner closet stored before its named neighbor',
    walls: closetWalls,
    named: [
      { at: CLOSET_POINT, name: 'Closet' },
      { at: BEDROOM_POINT, name: 'Bedroom' },
    ],
    unnamed: [],
  },
  {
    label: 'a named island room inside an unnamed room',
    walls: islandWalls,
    named: [{ at: ISLAND_POINT, name: 'Atrium' }],
    unnamed: [HALL_POINT],
  },
  {
    label: 'an island room stored before the named room around it',
    walls: islandWalls,
    named: [
      { at: ISLAND_POINT, name: 'Atrium' },
      { at: HALL_POINT, name: 'Hall' },
    ],
    unnamed: [],
  },
]

/** A version 18 document: names live in `roomOverrides`, keyed by the walls of each room. */
function versionEighteenDocument(fixture: MigratedFloor): unknown {
  const floor = createFloor('Ground', { id: FLOOR_ID, walls: fixture.walls() })
  const rooms = deriveFloorPlanGeometry(floor).rooms
  const roomOverrides: Record<string, RoomOverride> = {}
  for (const { at, name } of fixture.named) {
    roomOverrides[roomHolding(rooms, at)!.wallIds.join('|')] = { name }
  }
  const base = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...base,
    meta: { ...base.meta, schemaVersion: VERSION_EIGHTEEN, schemaRevision: 0 },
    floors: [floor],
    roomOverrides,
  }
}

function migratedProject(fixture: MigratedFloor): Project {
  return migrateProject(structuredClone(versionEighteenDocument(fixture)) as Project)
}

function geometryOf(project: Project) {
  return deriveFloorPlanGeometry(project.floors[0]!, { records: project.roomRecords })
}

function expectEachNameOnItsOwnRoom(project: Project, fixture: MigratedFloor): void {
  const { rooms, setAside } = geometryOf(project)
  for (const { at, name } of fixture.named) expect(roomHolding(rooms, at)?.name).toBe(name)
  for (const at of fixture.unnamed) expect(roomHolding(rooms, at)?.recordId).toBeUndefined()
  expect(setAside.unboundRecordIds).toEqual([])
}

function expectRecordsSidedAndAnchoredInTheirOwnRooms(project: Project): void {
  const { rooms } = geometryOf(project)
  for (const record of project.roomRecords ?? []) {
    expect(record.boundary.every((face) => face.side !== undefined)).toBe(true)
    const own = rooms.find((room) => room.recordId === record.id)
    expect(own).toBeDefined()
    expect(record.anchor).toBeDefined()
    expect(roomHolding(rooms, record.anchor!)).toBe(own)
  }
}

describe('a migrated room key before and at the first wall edit', () => {
  it.each(floors)('shows each name on its own room after the migration of $label', (fixture) => {
    expectEachNameOnItsOwnRoom(migratedProject(fixture), fixture)
  })

  it.each(floors)('keeps each name on its own room after one wall edit of $label', (fixture) => {
    const project = migratedProject(fixture)
    const recordsBefore = structuredClone(project.roomRecords)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addWall(FLOOR_ID, EDIT_START, EDIT_END))

    expectEachNameOnItsOwnRoom(project, fixture)
    expectRecordsSidedAndAnchoredInTheirOwnRooms(project)
    dispatcher.undo()
    expect(project.roomRecords).toStrictEqual(recordsBefore)
  })
})
