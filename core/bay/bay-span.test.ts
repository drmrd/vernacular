import { describe, expect, it } from 'vitest'
import { floorWith } from '../elements/edit-test-support'
import { createOpening, createWall } from '../model/factories'
import type { Bay } from '../model/bay'
import type { Floor, Opening, Wall } from '../model/types'
import { BAY_MESSAGES } from './bay-messages'
import { bayStretch, checkBaySpan } from './bay-span'
import { sampleBay } from './bay-test-support'

const SOUTH = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })

function floorOf(parts: { walls?: Wall[]; openings?: Opening[]; bays?: Bay[] } = {}): Floor {
  return floorWith('ground', {
    walls: [SOUTH, ...(parts.walls ?? [])],
    openings: parts.openings ?? [],
    bays: parts.bays ?? [],
  })
}

function window(position: number, width: number, hostWallId = 'south'): Opening {
  return createOpening({ id: 'w1', type: 'double-hung-window', hostWallId, position, width })
}

describe('the stretch of a bay on its wall', () => {
  it('runs from half the width before the position to half the width after it', () => {
    expect(bayStretch(sampleBay())).toEqual({ from: 2800, to: 5200 })
  })
})

describe('the span of a bay and the openings on its wall', () => {
  it('accepts a bay on a wall with no other element', () => {
    const bay = sampleBay()

    expect(checkBaySpan(bay, floorOf({ bays: [bay] }))).toBeUndefined()
  })

  it('refuses a bay across an opening', () => {
    expect(checkBaySpan(sampleBay(), floorOf({ openings: [window(4000, 900)] }))).toBe(
      BAY_MESSAGES.acrossAnOpening,
    )
  })

  it('refuses a bay that an opening overlaps at one end', () => {
    expect(checkBaySpan(sampleBay(), floorOf({ openings: [window(5000, 900)] }))).toBe(
      BAY_MESSAGES.acrossAnOpening,
    )
  })

  it('accepts an opening that touches the end of the bay and one on another wall', () => {
    const touching = window(5650, 900)
    const elsewhere = window(4000, 900, 'east')

    expect(checkBaySpan(sampleBay(), floorOf({ openings: [touching, elsewhere] }))).toBeUndefined()
  })
})

describe('the span of a bay and the other bays on its wall', () => {
  it('refuses a bay across another bay', () => {
    const other = sampleBay({ id: 'bay-2', position: 6000 })

    expect(checkBaySpan(sampleBay(), floorOf({ bays: [other] }))).toBe(
      BAY_MESSAGES.acrossAnotherBay,
    )
  })

  it('does not count the bay it is checking, which the floor may already hold', () => {
    const bay = sampleBay()

    expect(checkBaySpan(bay, floorOf({ bays: [bay] }))).toBeUndefined()
  })

  it('accepts a bay that touches the end of another and a bay on another wall', () => {
    const touching = sampleBay({ id: 'bay-2', position: 6400 })
    const elsewhere = sampleBay({ id: 'bay-3', hostWallId: 'east' })

    expect(checkBaySpan(sampleBay(), floorOf({ bays: [touching, elsewhere] }))).toBeUndefined()
  })

  it('counts a bay on the other side of the wall as taking the stretch', () => {
    const inside = sampleBay({ id: 'bay-2', side: 'negative', position: 4000 })

    expect(checkBaySpan(sampleBay(), floorOf({ bays: [inside] }))).toBe(
      BAY_MESSAGES.acrossAnotherBay,
    )
  })
})

describe('the span of a bay and the walls that meet its wall', () => {
  const meetingAt = (x: number): Wall => createWall({ x, y: 0 }, { x, y: 3000 }, { id: 'party' })

  it('refuses a bay across a wall that meets its wall inside the span', () => {
    expect(checkBaySpan(sampleBay(), floorOf({ walls: [meetingAt(4000)] }))).toBe(
      BAY_MESSAGES.acrossAJunction,
    )
  })

  it('accepts a bay when the other wall meets its wall outside the span', () => {
    expect(
      checkBaySpan(sampleBay(), floorOf({ walls: [meetingAt(1000), meetingAt(7000)] })),
    ).toBeUndefined()
  })

  it('accepts a bay when a wall near it ends short of its wall', () => {
    const short = createWall({ x: 4000, y: 1500 }, { x: 4000, y: 3000 }, { id: 'party' })

    expect(checkBaySpan(sampleBay(), floorOf({ walls: [short] }))).toBeUndefined()
  })
})
