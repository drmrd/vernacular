import { describe, expect, it } from 'vitest'
import {
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import { createWall } from '../../model/factories'
import type { Floor } from '../../model/types'
import {
  REMOVED_WALL,
  ROOM_SIDE_MM,
  projectRead,
  roomOn,
  roomsShown,
  withRoomWalls,
} from './shared-floor-id-read-test-support'

const NORTH_WEST = { x: 0, y: ROOM_SIDE_MM }

/** The story with another wall in place of its last one, which closed the room. */
function withLastWall(story: Floor, last: ReturnType<typeof createWall>): Floor {
  return { ...story, walls: [...story.walls.slice(0, -1), last] }
}

// Each story has wall ids of its own, and the room below has no record. The point of the record lies
// inside the outline of that room too.
describe('decoding a room record above an unnamed room of the floor whose id was shared', () => {
  const ground = withRoomWalls(groundStory(), 'ground')
  const upper = withRoomWalls(upperStory(), 'upper')
  const nursery = roomOn('Nursery', upper)

  it('moves the record to the floor that has its walls when they do not close', () => {
    const halfWall = createWall(NORTH_WEST, { x: 0, y: ROOM_SIDE_MM / 2 }, { id: 'upper-west' })

    const read = projectRead({
      ...projectWithFloors(ground, withLastWall(upper, halfWall)),
      roomRecords: [nursery],
    })

    expect(read.roomRecords).toEqual([{ ...nursery, floorId: read.floors[1]?.id }])
  })

  it('moves the record to the floor that has three of its four walls', () => {
    const open = { ...upper, walls: upper.walls.slice(0, -1) }

    const read = projectRead({ ...projectWithFloors(ground, open), roomRecords: [nursery] })

    expect(read.roomRecords).toEqual([{ ...nursery, floorId: read.floors[1]?.id }])
  })

  it('moves the record to the floor of its room and leaves the room below without a name', () => {
    const read = projectRead({ ...projectWithFloors(ground, upper), roomRecords: [nursery] })

    expect(read.roomRecords).toEqual([{ ...nursery, floorId: read.floors[1]?.id }])
    expect(roomsShown(read).map(({ name }) => name)).toEqual([undefined, 'Nursery'])
  })

  it('moves the record of an attic past both floors below it', () => {
    const attic = withRoomWalls(upperStory('Attic'), 'attic')
    const studio = roomOn('Studio', attic)

    const read = projectRead({ ...projectWithFloors(ground, upper, attic), roomRecords: [studio] })

    expect(read.roomRecords).toEqual([{ ...studio, floorId: read.floors[2]?.id }])
  })
})

describe('decoding a room record whose walls do not settle the floor', () => {
  it('keeps a record with no walls and no room on the first floor alone', () => {
    const porch = { ...roomOn('Porch', groundStory()), boundary: [] }

    const read = projectRead({
      ...projectWithFloors(groundStory(), upperStory()),
      roomRecords: [porch],
    })

    expect(read.roomRecords).toEqual([porch])
  })

  it('gives the record to each floor with a room at its point when no floor has its walls', () => {
    const upper = withRoomWalls(upperStory(), 'upper')
    const attic = withRoomWalls(upperStory('Attic'), 'attic')
    const den = { ...roomOn('Den', upper), boundary: [REMOVED_WALL] }

    const read = projectRead({
      ...projectWithFloors(groundStory(), upper, attic),
      roomRecords: [den],
    })

    expect(read.roomRecords).toEqual([
      { ...den, floorId: read.floors[1]?.id },
      { ...den, id: 'room-den-2', floorId: read.floors[2]?.id },
    ])
  })

  // The copied story kept three wall ids, and its room still showed the name of the record.
  it('gives a copied story its own record when one of its walls was drawn again', () => {
    const ground = withRoomWalls(groundStory(), 'copied')
    const redrawn = createWall(NORTH_WEST, { x: 0, y: 0 }, { id: 'redrawn-west' })
    const parlor = roomOn('Parlor', ground)
    const stored = {
      ...projectWithFloors(ground, withLastWall(withRoomWalls(upperStory(), 'copied'), redrawn)),
      roomRecords: [parlor],
    }

    const read = projectRead(stored)

    expect(roomsShown(read)).toEqual(roomsShown(stored))
    expect(read.roomRecords).toEqual([
      parlor,
      { ...parlor, id: 'room-parlor-2', floorId: read.floors[1]?.id },
    ])
  })
})
