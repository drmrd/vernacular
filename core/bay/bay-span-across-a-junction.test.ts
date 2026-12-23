import { describe, expect, it } from 'vitest'
import { floorWith } from '../elements/edit-test-support'
import { createWall } from '../model/factories'
import type { Floor } from '../model/types'
import { BAY_MESSAGES } from './bay-messages'
import { bayStretch, checkBaySpan } from './bay-span'
import { sampleBay } from './bay-test-support'

const SOUTH = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })

function floorWithWallMeetingAt(x: number): Floor {
  const party = createWall({ x, y: 0 }, { x, y: 3000 }, { id: 'party' })
  return floorWith('ground', { walls: [SOUTH, party], openings: [], bays: [] })
}

describe('a bay and a wall that meets its host wall', () => {
  const { from, to } = bayStretch(sampleBay())

  it('is refused when the wall meets the host wall between the two ends of the bay', () => {
    const middle = (from + to) / 2

    expect(checkBaySpan(sampleBay(), floorWithWallMeetingAt(middle))).toBe(
      BAY_MESSAGES.acrossAJunction,
    )
  })

  it.each([
    ['start', from],
    ['end', to],
  ])('is accepted when the wall meets the host wall at the %s of the bay', (_, along) => {
    expect(checkBaySpan(sampleBay(), floorWithWallMeetingAt(along))).toBeUndefined()
  })
})
