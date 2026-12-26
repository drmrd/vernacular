import { describe, expect, it } from 'vitest'
import {
  bytesOf,
  fixtureDocument,
  projectOf,
  type Json,
} from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  SHARED_FLOOR_ID,
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import { createWall } from '../../model/factories'
import type { Floor, Project, RoomRecord } from '../../model/types'
import { deriveSceneGraph } from '../../scene/scene-graph'
import { projectRead } from './shared-floor-id-read-test-support'

const ROOM_SIDE_MM = 3000
const LOW_CEILING_MM = 2100
const OUTSIDE = { x: -ROOM_SIDE_MM, y: -ROOM_SIDE_MM }
const REMOVED_WALL = { wallId: 'wall-removed' }
/** The last schema version that names a room by its walls alone, with no floor. */
const VERSION_WITH_ROOM_KEYS = 18

function floorsRead(...floors: Floor[]): readonly Floor[] {
  return projectRead(projectWithFloors(...floors)).floors
}

/** The story with four walls around one room, with wall ids that no other story has. */
function withRoomWalls(story: Floor, prefix: string): Floor {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: ROOM_SIDE_MM, y: 0 }
  const northEast = { x: ROOM_SIDE_MM, y: ROOM_SIDE_MM }
  const northWest = { x: 0, y: ROOM_SIDE_MM }
  const walls = [
    createWall(southWest, southEast, { id: `${prefix}-south` }),
    createWall(southEast, northEast, { id: `${prefix}-east` }),
    createWall(northEast, northWest, { id: `${prefix}-north` }),
    createWall(northWest, southWest, { id: `${prefix}-west` }),
  ]
  return { ...story, walls }
}

/** A named room record bounded by all walls of the story. */
function roomOn(name: string, story: Floor): RoomRecord {
  return {
    id: `room-${name.toLowerCase()}`,
    name,
    floorId: story.id,
    boundary: story.walls.map((wall) => ({ wallId: wall.id })),
    anchor: { x: ROOM_SIDE_MM / 2, y: ROOM_SIDE_MM / 2 },
  }
}

/** The name and the ceiling height of each room that the project shows, story by story. */
function roomsShown(project: Project) {
  return deriveSceneGraph(project).rooms.map(({ name, ceilingHeight }) => ({ name, ceilingHeight }))
}

describe('decoding a plan file whose floors share an id', () => {
  it('gives the later floor an id of its own and keeps all else of both stories', () => {
    const [ground, upper] = floorsRead(groundStory(), upperStory())

    expect(ground).toEqual(groundStory())
    expect(upper?.id).not.toBe(SHARED_FLOOR_ID)
    expect(upper).toEqual({ ...upperStory(), id: upper?.id })
  })

  it('gives every floor of three with one id an id of its own', () => {
    const floors = floorsRead(groundStory(), upperStory(), upperStory('Attic'))

    expect(floors.map((floor) => floor.name)).toEqual(['Ground floor', 'Upper floor', 'Attic'])
    expect(new Set(floors.map((floor) => floor.id)).size).toBe(floors.length)
  })

  it('passes over an id that a floor of the file already has', () => {
    const stored = { ...upperStory('Attic'), id: `${SHARED_FLOOR_ID}-2` }

    const floors = floorsRead(groundStory(), upperStory(), stored)

    expect(floors.map((floor) => floor.id)).toEqual([
      SHARED_FLOOR_ID,
      `${SHARED_FLOOR_ID}-3`,
      `${SHARED_FLOOR_ID}-2`,
    ])
  })

  // A file that is opened and not saved is repaired again at the next open.
  it('gives the same ids at each read of the same bytes', () => {
    const stored = [groundStory(), upperStory()]

    expect(floorsRead(...stored)).toEqual(floorsRead(...stored))
  })

  it('reads floors with ids of their own as they are stored', () => {
    const stored = [groundStory(), { ...upperStory(), id: 'floor-upper' }]

    expect(floorsRead(...stored)).toEqual(stored)
  })
})

describe('decoding the room records of floors that share an id', () => {
  it('moves the record of a room to the later floor that has its walls', () => {
    const ground = withRoomWalls(groundStory(), 'ground')
    const upper = withRoomWalls(upperStory(), 'upper')
    const parlor = roomOn('Parlor', ground)
    const nursery = roomOn('Nursery', upper)

    const read = projectRead({
      ...projectWithFloors(ground, upper),
      roomRecords: [parlor, nursery],
    })

    expect(read.roomRecords).toEqual([parlor, { ...nursery, floorId: read.floors[1]?.id }])
  })

  // The story was copied with its wall ids, so the record names a room of each.
  it('gives each story a record of its own when both have the walls of the room', () => {
    const ground = withRoomWalls(groundStory(), 'copied')
    const parlor = { ...roomOn('Parlor', ground), ceilingHeight: LOW_CEILING_MM }
    const stored = {
      ...projectWithFloors(ground, withRoomWalls(upperStory(), 'copied')),
      roomRecords: [parlor],
    }

    const read = projectRead(stored)

    expect(roomsShown(read)).toEqual(roomsShown(stored))
    expect(read.roomRecords).toEqual([
      parlor,
      { ...parlor, id: 'room-parlor-2', floorId: read.floors[1]?.id },
    ])
  })

  it('passes over an id that a record of the file already has', () => {
    const ground = withRoomWalls(groundStory(), 'copied')
    const parlor = roomOn('Parlor', ground)
    const gone = { ...parlor, id: 'room-parlor-2', anchor: OUTSIDE, boundary: [REMOVED_WALL] }

    const read = projectRead({
      ...projectWithFloors(
        ground,
        withRoomWalls(upperStory(), 'copied'),
        withRoomWalls(upperStory('Attic'), 'copied'),
      ),
      roomRecords: [parlor, gone],
    })

    const [, upper, attic] = read.floors
    expect(read.roomRecords).toEqual([
      parlor,
      { ...parlor, id: 'room-parlor-3', floorId: upper?.id },
      { ...parlor, id: 'room-parlor-4', floorId: attic?.id },
      gone,
    ])
  })

  it('keeps the id of a record on the first story that has the room', () => {
    const upper = withRoomWalls(upperStory(), 'copied')
    const nursery = roomOn('Nursery', upper)

    const read = projectRead({
      ...projectWithFloors(groundStory(), upper, withRoomWalls(upperStory('Attic'), 'copied')),
      roomRecords: [nursery],
    })

    expect(read.roomRecords).toEqual([
      { ...nursery, floorId: read.floors[1]?.id },
      { ...nursery, id: 'room-nursery-2', floorId: read.floors[2]?.id },
    ])
  })

  it('gives each story a record when both have its walls but no closed room', () => {
    const hall = roomOn('Hall', upperStory())

    const read = projectRead({
      ...projectWithFloors(groundStory(), upperStory()),
      roomRecords: [hall],
    })

    expect(read.roomRecords).toEqual([
      hall,
      { ...hall, id: 'room-hall-2', floorId: read.floors[1]?.id },
    ])
  })

  // Some wall ids of a copied story stay as they were, and some walls of it are new.
  it('moves a record to the later floor when the first floor has only some of its walls', () => {
    const newWall = createWall({ x: 0, y: 0 }, { x: 0, y: ROOM_SIDE_MM }, { id: 'upper-east' })
    const upper = { ...upperStory(), walls: [...upperStory().walls, newWall] }
    const landing = roomOn('Landing', upper)

    const read = projectRead({
      ...projectWithFloors(groundStory(), upper),
      roomRecords: [landing],
    })

    expect(read.roomRecords).toEqual([{ ...landing, floorId: read.floors[1]?.id }])
  })

  // The point of such a record names a room on each story, also where the walls differ.
  it('gives each story a record when a wall of the record is gone', () => {
    const upper = withRoomWalls(upperStory(), 'upper')
    const room = roomOn('Nursery', upper)
    const nursery = { ...room, boundary: [...room.boundary, REMOVED_WALL] }
    const stored = {
      ...projectWithFloors(withRoomWalls(groundStory(), 'ground'), upper),
      roomRecords: [nursery],
    }

    const read = projectRead(stored)

    expect(roomsShown(read)).toEqual(roomsShown(stored))
    expect(read.roomRecords).toEqual([
      nursery,
      { ...nursery, id: 'room-nursery-2', floorId: read.floors[1]?.id },
    ])
  })

  it('leaves a record of another floor there, though a floor of the shared id has its walls', () => {
    const upper = withRoomWalls(upperStory(), 'upper')
    const attic = { ...upper, id: 'floor-attic', name: 'Attic' }
    const studio = roomOn('Studio', attic)

    const read = projectRead({
      ...projectWithFloors(withRoomWalls(groundStory(), 'ground'), attic, upper),
      roomRecords: [studio],
    })

    expect(read.roomRecords).toEqual([studio])
  })
})

/** A stored version-18 file of two stories and a room on each, with one floor id for both. */
function versionEighteenBytesWithSharedId(): Uint8Array {
  const document = fixtureDocument(VERSION_WITH_ROOM_KEYS)
  const [ground, upper] = document.floors as [Json, Json]
  upper.id = ground.id
  document.stairs = []
  return bytesOf(document)
}

describe('decoding a version-18 plan file whose floors share an id', () => {
  it('keeps the data of each room on the floor that has its walls', () => {
    const { floors, roomRecords } = projectOf(versionEighteenBytesWithSharedId())

    expect(roomRecords?.map(({ name, floorId }) => [name, floorId])).toEqual([
      ['Front Parlor', floors[0]?.id],
      ['Primary Bedroom', floors[1]?.id],
    ])
  })
  it('keeps the data of a room on both stories when the copy kept its wall ids', () => {
    const document = fixtureDocument(VERSION_WITH_ROOM_KEYS)
    const [ground, upper] = document.floors as [Json, Json]
    document.floors = [ground, { ...structuredClone(ground), elevation: upper.elevation }]
    document.stairs = []

    const project = projectOf(bytesOf(document))

    expect(roomsShown(project).map(({ name }) => name)).toEqual(['Front Parlor', 'Front Parlor'])
  })
})
