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
  planFileBytes,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import { createWall } from '../../model/factories'
import type { Floor, Project, RoomRecord } from '../../model/types'
import { decodeDocument } from './decode-document'

const ROOM_SIDE_MM = 3000
/** The last schema version that names a room by its walls alone, with no floor. */
const VERSION_WITH_ROOM_KEYS = 18

function projectRead(stored: Project): Project {
  const result = decodeDocument(planFileBytes(stored))
  if (!result.ok) throw new Error(`Expected a project: ${JSON.stringify(result.failure)}`)
  return result.value.project
}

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

  it('leaves a record on the first floor when that floor also has its walls', () => {
    const hall = roomOn('Hall', upperStory())

    const read = projectRead({
      ...projectWithFloors(groundStory(), upperStory()),
      roomRecords: [hall],
    })

    expect(read.roomRecords).toEqual([hall])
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

  it('leaves a record on the first floor when a later floor has only some of its walls', () => {
    const upper = withRoomWalls(upperStory(), 'upper')
    const room = roomOn('Porch', upper)
    const porch = { ...room, boundary: [...room.boundary, { wallId: 'wall-removed' }] }

    const read = projectRead({
      ...projectWithFloors(withRoomWalls(groundStory(), 'ground'), upper),
      roomRecords: [porch],
    })

    expect(read.roomRecords).toEqual([porch])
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
})
