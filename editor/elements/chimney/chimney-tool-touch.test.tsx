import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { cantedBayWalls } from '../roof/roof-tool-test-support'
import {
  liveRegionText,
  mountArmed,
  press,
  stackAround,
  stackTurnedAt,
} from './chimney-tool-test-support'

const EIGHTH_TURN = Math.PI / 4
const OPEN_FLOOR: Point = { x: 2000, y: 3000 }
const TAPPED_SPOT: Point = { x: 5000, y: 3000 }

/** A room with slanted walls, so one R turns 45 degrees and a turned ghost differs from an unturned one. */
const SLANTED_ROOM = { walls: cantedBayWalls() }

describe('a tap with the Chimney tool, as a touch screen sends it', () => {
  it('leaves the ghost where the finger came down, though the pointer then goes out of the plan', async () => {
    const { moveTo, tapAt, ghostCorners } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await press('ArrowLeft')

    tapAt(TAPPED_SPOT, 'touch')

    expect(ghostCorners()).toEqual(stackAround(TAPPED_SPOT))
  })

  it('lets R turn the ghost at the point of the tap, by the stops of the room there', async () => {
    const { moveTo, tapAt, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)
    await press('ArrowLeft')

    tapAt(TAPPED_SPOT, 'touch')
    await press('r')

    expect(ghostCorners()).toEqual(stackTurnedAt(TAPPED_SPOT, EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 45 degrees')
  })

  it('still sends the ghost back to the keyboard candidate when a mouse moves and then leaves', async () => {
    const { moveTo, tapAt, leavePlan, ghostCorners, candidate, stackWhereItSnaps } =
      await mountArmed()
    tapAt(TAPPED_SPOT, 'touch')

    moveTo(OPEN_FLOOR)
    leavePlan()

    expect(ghostCorners()).toEqual(stackWhereItSnaps(candidate()!))
  })
})

describe('a tap with the Chimney tool, as a mouse sends it', () => {
  it('sends the ghost back to the keyboard candidate when the pointer leaves after the click', async () => {
    const { moveTo, tapAt, ghostCorners, candidate, stackWhereItSnaps } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await press('ArrowLeft')

    tapAt(TAPPED_SPOT, 'mouse')

    expect(ghostCorners()).toEqual(stackWhereItSnaps(candidate()!))
    expect(ghostCorners()).not.toEqual(stackAround(TAPPED_SPOT))
  })
})

describe('a tap with the Chimney tool, from a pointer that reports no type', () => {
  it('sends the ghost back to the keyboard candidate, as for a mouse', async () => {
    const { moveTo, tapAt, ghostCorners, candidate, stackWhereItSnaps } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await press('ArrowLeft')

    tapAt(TAPPED_SPOT, 'unreported')

    expect(ghostCorners()).toEqual(stackWhereItSnaps(candidate()!))
    expect(ghostCorners()).not.toEqual(stackAround(TAPPED_SPOT))
  })
})

describe('a tap with the Chimney tool, as a pen sends it', () => {
  it('leaves the ghost where the pen came down, though the pointer then goes out of the plan', async () => {
    const { moveTo, tapAt, ghostCorners } = await mountArmed()
    moveTo(OPEN_FLOOR)
    await press('ArrowLeft')

    tapAt(TAPPED_SPOT, 'pen')

    expect(ghostCorners()).toEqual(stackAround(TAPPED_SPOT))
  })

  it('lets R turn the ghost at the point of the tap, by the stops of the room there', async () => {
    const { moveTo, tapAt, ghostCorners } = await mountArmed(SLANTED_ROOM)
    moveTo(OPEN_FLOOR)
    await press('ArrowLeft')

    tapAt(TAPPED_SPOT, 'pen')
    await press('r')

    expect(ghostCorners()).toEqual(stackTurnedAt(TAPPED_SPOT, EIGHTH_TURN))
  })
})
