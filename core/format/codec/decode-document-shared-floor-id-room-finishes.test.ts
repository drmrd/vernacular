import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { roomSurfaceKey, solidTreatment, type SurfaceTreatment } from '../../model/paint'
import {
  groundStory,
  projectWithFloors,
  upperStory,
} from '../../model/shared-floor-id-test-support'
import type { Floor, RoomRecord } from '../../model/types'
import { projectRead, roomOn, withRoomWalls } from './shared-floor-id-read-test-support'

const TILE = solidTreatment(colorFromHex('#d9d4c7'), 'satin')
const SKY_BLUE = solidTreatment(colorFromHex('#bcd3e0'), 'flat')
const SAGE = solidTreatment(colorFromHex('#9aa583'), 'matte')

/** The stories have the same walls, so a record of one room names a room on each of them. */
function copiedStories(...upperNames: string[]): Floor[] {
  const stories = [groundStory(), ...upperNames.map((name) => upperStory(name))]
  return stories.map((story) => withRoomWalls(story, 'copied'))
}

const PARLOR = roomOn('Parlor', withRoomWalls(groundStory(), 'copied'))

function readWith(
  floors: readonly Floor[],
  record: RoomRecord,
  paint: Record<string, SurfaceTreatment>,
) {
  return projectRead({ ...projectWithFloors(...floors), roomRecords: [record], paint })
}

describe('decoding the finishes of one room when floors share an id', () => {
  it('gives each copy of the record the finishes of its floor, its ceiling, and its walls', () => {
    const stored = {
      [roomSurfaceKey('room-floor', PARLOR.id)]: TILE,
      [roomSurfaceKey('room-ceiling', PARLOR.id)]: SKY_BLUE,
      [roomSurfaceKey('room-walls', PARLOR.id)]: SAGE,
    }

    const read = readWith(copiedStories('Upper floor', 'Attic'), PARLOR, stored)

    expect(read.roomRecords?.map(({ id }) => id)).toEqual([
      'room-parlor',
      'room-parlor-2',
      'room-parlor-3',
    ])
    expect(read.paint).toStrictEqual({
      ...stored,
      [roomSurfaceKey('room-floor', 'room-parlor-2')]: TILE,
      [roomSurfaceKey('room-ceiling', 'room-parlor-2')]: SKY_BLUE,
      [roomSurfaceKey('room-walls', 'room-parlor-2')]: SAGE,
      [roomSurfaceKey('room-floor', 'room-parlor-3')]: TILE,
      [roomSurfaceKey('room-ceiling', 'room-parlor-3')]: SKY_BLUE,
      [roomSurfaceKey('room-walls', 'room-parlor-3')]: SAGE,
    })
  })

  it('gives the copy no finish of the ceiling when only the floor of the room has one', () => {
    const read = readWith(copiedStories('Upper floor'), PARLOR, {
      [roomSurfaceKey('room-floor', PARLOR.id)]: TILE,
    })

    expect(read.paint).toStrictEqual({
      [roomSurfaceKey('room-floor', 'room-parlor')]: TILE,
      [roomSurfaceKey('room-floor', 'room-parlor-2')]: TILE,
    })
  })

  it('keeps the finish under the one record when the record moves to a later floor', () => {
    const upper = withRoomWalls(upperStory(), 'upper')
    const nursery = roomOn('Nursery', upper)
    const stored = {
      [roomSurfaceKey('room-floor', nursery.id)]: TILE,
      [roomSurfaceKey('room-walls', nursery.id)]: SAGE,
    }

    const read = readWith([withRoomWalls(groundStory(), 'ground'), upper], nursery, stored)

    expect(read.roomRecords).toEqual([{ ...nursery, floorId: read.floors[1]?.id }])
    expect(read.paint).toStrictEqual(stored)
  })
})

// A finish can outlive the record of its room, and it must not show in another room.
describe('the new id of a copied room record, in a file with the finish of a removed record', () => {
  it.each(['room-floor', 'room-ceiling', 'room-walls'] as const)(
    'passes over the id that a %s finish still has',
    (kind) => {
      const parlor = { ...PARLOR, id: 'room:parlor' }
      const stored = { [roomSurfaceKey(kind, 'room:parlor-2')]: TILE }

      const read = readWith(copiedStories('Upper floor'), parlor, stored)

      expect(read.roomRecords?.map(({ id }) => id)).toEqual(['room:parlor', 'room:parlor-3'])
      expect(read.paint).toStrictEqual(stored)
    },
  )
})
