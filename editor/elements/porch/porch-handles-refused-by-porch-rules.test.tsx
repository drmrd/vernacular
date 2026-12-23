import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  exampleBuildingWalls,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { FAR_EDGE_HANDLE, sortedCorners, spokenSentence } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const NO_ROOM_FOR_COLUMNS =
  'The column line must keep every porch edge at least one pier width long'
const NO_ROOF_BODY =
  'Porch porch-wrap-around has an edge with no roof body: the outline is too thin there to give a roof'

// The front porch stands on the wall face at y = -100, so these make it 1000 and 500 deep. Its
// piers are 400 wide, which leaves no column line on a porch less than 800 deep.
const FAR_EDGE_1000_DEEP: Point = { x: FAR_EDGE_HANDLE.x, y: -1100 }
const FAR_EDGE_500_DEEP: Point = { x: FAR_EDGE_HANDLE.x, y: -600 }

// The west arm of the wrap-around porch runs from the wall face at x = 0 to x = -2000.
const WEST_ARM_HANDLE: Point = { x: -2000, y: 2000 }
const WEST_ARM_500_WIDE: Point = { x: -500, y: 2000 }
const WEST_ARM_1_WIDE: Point = { x: -1, y: 2000 }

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

  it('stops an arm at the last width that gives a roof, and says why', () => {
    const mounted = mountSelectedPorch(wrapAroundPorch(), { walls: exampleBuildingWalls() })
    mounted.turnSnappingOff()

    mounted.pressDown(WEST_ARM_HANDLE)
    mounted.dragTo(WEST_ARM_500_WIDE)
    mounted.dragTo(WEST_ARM_1_WIDE)
    mounted.release(WEST_ARM_1_WIDE)

    expect(sortedCorners(mounted.storedPorch()!)[0]!.x).toBe(WEST_ARM_500_WIDE.x)
    expect(planNotice()).toBe(NO_ROOF_BODY)
  })
})
