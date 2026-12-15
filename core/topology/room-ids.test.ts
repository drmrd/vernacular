import { describe, expect, it } from 'vitest'
import type { WallSide } from '../model/types'
import { recordIdFromRoomId, roomIdFromFaces, roomIdFromRecord } from './room-ids'

function face(wallId: string, side: WallSide = 'positive'): { wallId: string; side: WallSide } {
  return { wallId, side }
}

describe('roomIdFromFaces', () => {
  it('gives different ids to two face lists that differ only by wall side', () => {
    const sameWallsOnTheirPositiveFaces = [face('a', 'positive'), face('b', 'positive')]
    const sameWallsWithOneNegativeFace = [face('a', 'positive'), face('b', 'negative')]

    expect(roomIdFromFaces(sameWallsWithOneNegativeFace)).not.toBe(
      roomIdFromFaces(sameWallsOnTheirPositiveFaces),
    )
  })
})

describe('recordIdFromRoomId', () => {
  it('recovers the record id that roomIdFromRecord was given', () => {
    expect(recordIdFromRoomId(roomIdFromRecord('parlor'))).toBe('parlor')
  })

  it('returns undefined for a room id built from wall faces', () => {
    expect(recordIdFromRoomId(roomIdFromFaces([face('a'), face('b')]))).toBeUndefined()
  })

  it('returns undefined for an arbitrary string', () => {
    expect(recordIdFromRoomId('parlor')).toBeUndefined()
  })
})
