import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  exampleBuildingWalls,
  threeSidedPorch,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { FAR_EDGE_HANDLE, sortedCorners, spokenSentence } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const NO_ROOM_FOR_COLUMNS =
  'The column line must keep every porch edge at least one pier width long'
const EDGE_TOO_SHORT = 'Every porch edge must be at least 1 mm long'
const OUTLINE_CROSSES_ITSELF = 'A porch outline must not cross itself'
const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'

// The front porch stands on the wall face at y = -100, so these make it 1000 and 500 deep. Its
// piers are 400 wide, which leaves no column line on a porch less than 800 deep.
const FAR_EDGE_1000_DEEP: Point = { x: FAR_EDGE_HANDLE.x, y: -1100 }
const FAR_EDGE_500_DEEP: Point = { x: FAR_EDGE_HANDLE.x, y: -600 }

// The west arm of the wrap-around porch runs from the wall face at x = 0 to x = -2000.
const WEST_ARM_HANDLE: Point = { x: -2000, y: 2000 }
const WEST_ARM_500_WIDE: Point = { x: -500, y: 2000 }
const WEST_ARM_HALF_A_MM_WIDE: Point = { x: -0.5, y: 2000 }

// 300 wide, which leaves no column line, and 1100 past the wall face, inside the house.
const NORTHWEST_CORNER: Point = { x: 1000, y: -100 }
const NORTHWEST_CORNER_NARROW_AND_INSIDE: Point = { x: 6700, y: 1000 }

// The south edge of the three-sided porch runs below the house, whose south face is at y = 0.
const SOUTH_ARM_HANDLE: Point = { x: 5000, y: -2000 }
const SOUTH_ARM_PAST_THE_FACE: Point = { x: 5000, y: 300 }
const SOUTH_ARM_FAR_INSIDE: Point = { x: 5000, y: 5000 }

/** The front porch made 1000 deep by a drag that then asks for 500, with the pointer still down. */
function dragFrontPorchTooShallow() {
  const mounted = mountSelectedPorch()
  mounted.turnSnappingOff()
  mounted.pressDown(FAR_EDGE_HANDLE)
  mounted.dragTo(FAR_EDGE_1000_DEEP)
  mounted.dragTo(FAR_EDGE_500_DEEP)
  return mounted
}

describe('a drag of a porch handle to an outline that the rules of the porch refuse', () => {
  it('stops at the last depth with room for the columns, and says why one time', () => {
    const mounted = dragFrontPorchTooShallow()
    expect(planNotice()).toBe(NO_ROOM_FOR_COLUMNS)
    const spoken = spokenSentence()
    expect(spoken).toHaveTextContent(NO_ROOM_FOR_COLUMNS)

    mounted.release(FAR_EDGE_500_DEEP)

    expect(sortedCorners(mounted.storedPorch()!)[0]!.y).toBe(FAR_EDGE_1000_DEEP.y)
    expect(planNotice()).toBe(NO_ROOM_FOR_COLUMNS)
    expect(spokenSentence()).toBe(spoken)
  })

  it('takes the reason down when the pointer goes back to a depth with room for them', () => {
    const mounted = dragFrontPorchTooShallow()
    expect(planNotice()).toBe(NO_ROOM_FOR_COLUMNS)

    mounted.dragTo(FAR_EDGE_1000_DEEP)

    expect(planNotice()).toBeNull()
  })

  it('keeps the width an arm had before the pointer made its end too short, and says why', () => {
    const mounted = mountSelectedPorch(wrapAroundPorch(), { walls: exampleBuildingWalls() })
    mounted.turnSnappingOff()

    mounted.pressDown(WEST_ARM_HANDLE)
    mounted.dragTo(WEST_ARM_500_WIDE)
    mounted.dragTo(WEST_ARM_HALF_A_MM_WIDE)
    mounted.release(WEST_ARM_HALF_A_MM_WIDE)

    expect(sortedCorners(mounted.storedPorch()!)[0]!.x).toBe(WEST_ARM_500_WIDE.x)
    expect(planNotice()).toBe(EDGE_TOO_SHORT)
  })
})

describe('a drag of a porch handle that the house and the rules of the porch both refuse', () => {
  it('on a rectangle porch, says that a porch cannot stand inside the house', () => {
    const mounted = mountSelectedPorch()
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(NORTHWEST_CORNER)
    mounted.dragTo(NORTHWEST_CORNER_NARROW_AND_INSIDE)
    mounted.release(NORTHWEST_CORNER_NARROW_AND_INSIDE)

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
  })

  it('on a porch with inside corners, says one time that the outline crosses itself', () => {
    const mounted = mountSelectedPorch(threeSidedPorch(), { walls: exampleBuildingWalls() })
    const before = structuredClone(mounted.storedPorch()!)
    mounted.turnSnappingOff()

    mounted.pressDown(SOUTH_ARM_HANDLE)
    mounted.dragTo(SOUTH_ARM_PAST_THE_FACE)
    expect(planNotice()).toBe(OUTLINE_CROSSES_ITSELF)
    const spoken = spokenSentence()
    expect(spoken).toHaveTextContent(OUTLINE_CROSSES_ITSELF)
    mounted.dragTo(SOUTH_ARM_FAR_INSIDE)
    mounted.release(SOUTH_ARM_FAR_INSIDE)

    expect(mounted.storedPorch()).toEqual(before)
    expect(planNotice()).toBe(OUTLINE_CROSSES_ITSELF)
    expect(spokenSentence()).toBe(spoken)
  })
})
