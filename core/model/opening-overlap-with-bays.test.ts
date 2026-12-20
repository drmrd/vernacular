import { describe, expect, it } from 'vitest'
import { sampleBay } from '../bay/bay-test-support'
import { createOpening } from './factories'
import {
  clampOpeningMove,
  clampOpeningResizeJamb,
  clampOpeningWidth,
  openingWouldOverlap,
} from './opening-overlap'
import type { Opening } from './types'

// The sample bay stands on wall `south` from 2800 to 5200: 2400 wide, centered at 4000.
const BAY_START = 2800
const BAY_END = 5200
const bay = sampleBay()
const farBay = sampleBay({ id: 'bay-far', position: 7000, width: 1000 })
const otherWallBay = sampleBay({ id: 'bay-north', hostWallId: 'north' })

function door(
  id: string,
  position: number,
  { width = 900, hostWallId = 'south' }: { width?: number; hostWallId?: string } = {},
): Opening {
  return createOpening({ id, type: 'door', hostWallId, position, width })
}

describe('an opening beside a bay', () => {
  it('overlaps the bay when its span strictly overlaps the span of the bay on the same wall', () => {
    expect(openingWouldOverlap(door('d', 3000), [], [bay])).toBe(true)
    expect(openingWouldOverlap(door('d', 4000, { width: 100 }), [], [bay])).toBe(true)
  })

  it('does not overlap a bay that it only touches, on either side', () => {
    expect(openingWouldOverlap(door('d', BAY_START - 450), [], [bay])).toBe(false)
    expect(openingWouldOverlap(door('d', BAY_END + 450), [], [bay])).toBe(false)
  })

  it('does not overlap a bay that stands clear or on another wall', () => {
    expect(openingWouldOverlap(door('d', 1000), [], [bay])).toBe(false)
    expect(openingWouldOverlap(door('d', 4000), [], [otherWallBay])).toBe(false)
    expect(openingWouldOverlap(door('d', 4000, { hostWallId: 'north' }), [], [bay])).toBe(false)
  })

  it('still overlaps the openings it is given, whether or not bays are given', () => {
    expect(openingWouldOverlap(door('d', 1000), [door('e', 1100)], [bay])).toBe(true)
    expect(openingWouldOverlap(door('d', 1000), [door('e', 1100)])).toBe(true)
  })

  it('takes the span of a bay as free when no bays are given', () => {
    expect(openingWouldOverlap(door('d', 3000), [])).toBe(false)
  })
})

describe('clampOpeningMove beside a bay', () => {
  it('stops flush against the near end of a bay when moving toward it from the start of the wall', () => {
    expect(clampOpeningMove(door('d', 1500), 4000, [], [bay])).toBe(BAY_START - 450)
  })

  it('stops flush against the far end of a bay when moving toward it from the end of the wall', () => {
    expect(clampOpeningMove(door('d', 6500), 3000, [], [bay])).toBe(BAY_END + 450)
  })

  it('returns a target that stays clear of the bay', () => {
    expect(clampOpeningMove(door('d', 1500), 2000, [], [bay])).toBe(2000)
  })

  it('is stopped by whichever of a bay and an opening is nearer', () => {
    const near = door('near', 2000, { width: 400 })

    expect(clampOpeningMove(door('d', 1000, { width: 500 }), 4000, [near], [bay])).toBe(1550)
    expect(clampOpeningMove(door('d', 1000, { width: 500 }), 4000, [], [bay])).toBe(BAY_START - 250)
  })

  it('is not stopped by a bay on another wall', () => {
    expect(clampOpeningMove(door('d', 1500), 4000, [], [otherWallBay])).toBe(4000)
  })
})

describe('clampOpeningWidth beside a bay', () => {
  it('grows an opening symmetrically until it meets the bay', () => {
    expect(clampOpeningWidth(door('d', 1500), 6000, [], [bay])).toBe(2 * (BAY_START - 1500))
  })

  it('grows to the width asked for when the bay is further away', () => {
    expect(clampOpeningWidth(door('d', 1500), 1200, [], [bay])).toBe(1200)
  })

  it('is bounded by the nearer of two bays, one on each side', () => {
    expect(clampOpeningWidth(door('d', 6000), 8000, [], [bay, farBay])).toBe(2 * (6500 - 6000))
  })
})

describe('clampOpeningResizeJamb beside a bay', () => {
  it('stops a dragged end jamb at the near end of the bay', () => {
    expect(clampOpeningResizeJamb(door('d', 1500), 'end', 4000, [], [bay])).toBe(BAY_START)
  })

  it('stops a dragged start jamb at the far end of the bay', () => {
    expect(clampOpeningResizeJamb(door('d', 6500), 'start', 3000, [], [bay])).toBe(BAY_END)
  })

  it('leaves a jamb that stays clear of the bay where it was dragged', () => {
    expect(clampOpeningResizeJamb(door('d', 1500), 'end', 2000, [], [bay])).toBe(2000)
  })

  it('is not stopped by a bay on another wall', () => {
    expect(clampOpeningResizeJamb(door('d', 1500), 'end', 4000, [], [otherWallBay])).toBe(4000)
  })
})

// A size in inches has no exact value in binary, so the place where an opening and a bay meet is
// off by less than a millionth of a millimeter.
describe('an opening that was dragged flush against a bay', () => {
  const inches = (count: number) => count * 25.4
  const bayPast = sampleBay({ position: inches(150), width: inches(73) })
  const bayBefore = sampleBay({ position: inches(100), width: inches(63) })

  function draggedTo(target: number, from: number, inchBay: typeof bay): Opening {
    const start = door('d', from, { width: inches(24) })
    return { ...start, position: clampOpeningMove(start, target, [], [inchBay]) }
  }

  const beforeIt = draggedTo(bayPast.position, 1500, bayPast)
  const pastIt = draggedTo(bayBefore.position, 6500, bayBefore)

  it('touches the bay and does not overlap it', () => {
    expect(beforeIt.position).toBeCloseTo(inches(101.5), 6)
    expect(openingWouldOverlap(beforeIt, [], [bayPast])).toBe(false)
    expect(pastIt.position).toBeCloseTo(inches(143.5), 6)
    expect(openingWouldOverlap(pastIt, [], [bayBefore])).toBe(false)
  })

  it('overlaps the bay when it stands one millimeter further in', () => {
    const further = { ...beforeIt, position: beforeIt.position + 1 }

    expect(openingWouldOverlap(further, [], [bayPast])).toBe(true)
  })

  it('is stopped by the bay again in a second drag', () => {
    expect(clampOpeningMove(beforeIt, 6500, [], [bayPast])).toBeCloseTo(inches(101.5), 6)
    expect(clampOpeningMove(pastIt, 500, [], [bayBefore])).toBeCloseTo(inches(143.5), 6)
  })

  it('is stopped by the bay when its jamb beside the bay is dragged', () => {
    const endJamb = clampOpeningResizeJamb(beforeIt, 'end', 5000, [], [bayPast])
    const startJamb = clampOpeningResizeJamb(pastIt, 'start', 500, [], [bayBefore])

    expect(endJamb).toBeCloseTo(inches(113.5), 6)
    expect(startJamb).toBeCloseTo(inches(131.5), 6)
  })
})
