import { describe, expect, it } from 'vitest'
import type { WallSide } from '../model/types'
import { roomIdFromFaces } from './room-ids'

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
