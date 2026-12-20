import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { FAR_EDGE_HANDLE } from './porch-handles-test-support'
import { pressOnHandle } from './porch-handle-keys-test-support'
import { NEAR_SIDE_HANDLE, nearAndFarY, porchStandingInTheHouse } from './porch-house-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const THREE_HUNDRED_INSIDE = { x: NEAR_SIDE_HANDLE.x, y: 300 }
const FAR_EDGE_600_OUT = { x: FAR_EDGE_HANDLE.x, y: FAR_EDGE_HANDLE.y - 600 }

describe('a handle of a porch that already stands 600 mm inside the house', () => {
  it('accepts a drag of the near side that makes the overlap smaller', () => {
    const mounted = mountSelectedPorch(porchStandingInTheHouse())
    mounted.turnSnappingOff()

    mounted.pressDown(NEAR_SIDE_HANDLE)
    mounted.dragTo(THREE_HUNDRED_INSIDE)
    mounted.release(THREE_HUNDRED_INSIDE)

    expect(nearAndFarY(mounted.storedPorch()!)).toEqual([300, -2500])
  })

  it('accepts a drag of the far side, which leaves the overlap as it is', () => {
    const mounted = mountSelectedPorch(porchStandingInTheHouse())
    mounted.turnSnappingOff()

    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_600_OUT)
    mounted.release(FAR_EDGE_600_OUT)

    expect(nearAndFarY(mounted.storedPorch()!)).toEqual([500, -3100])
  })

  it('accepts an arrow key that moves the near side out of the house by 100 mm', async () => {
    const mounted = mountSelectedPorch(porchStandingInTheHouse())

    await pressOnHandle('North edge', 'ArrowDown')

    expect(nearAndFarY(mounted.storedPorch()!)).toEqual([400, -2500])
  })
})
