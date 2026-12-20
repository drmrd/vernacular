import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { pressOnHandle } from './porch-handle-keys-test-support'
import { NEAR_SIDE_HANDLE, nearAndFarY, porchStandingInTheHouse } from './porch-house-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const INSIDE_THE_HOUSE = 'A porch cannot stand inside the house'
const THREE_HUNDRED_DEEPER = { x: NEAR_SIDE_HANDLE.x, y: NEAR_SIDE_HANDLE.y + 300 }

describe('a handle of a porch that already stands 600 mm inside the house', () => {
  it('refuses a drag of the near side that makes the overlap larger', () => {
    const mounted = mountSelectedPorch(porchStandingInTheHouse())
    mounted.turnSnappingOff()

    mounted.pressDown(NEAR_SIDE_HANDLE)
    mounted.dragTo(THREE_HUNDRED_DEEPER)
    mounted.release(THREE_HUNDRED_DEEPER)

    expect(nearAndFarY(mounted.storedPorch()!)).toEqual([500, -2500])
    expect(planNotice()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('refuses an arrow key that makes the overlap 100 mm larger', async () => {
    const mounted = mountSelectedPorch(porchStandingInTheHouse())

    await pressOnHandle('North edge', 'ArrowUp')

    expect(nearAndFarY(mounted.storedPorch()!)).toEqual([500, -2500])
    expect(liveRegionText()).toBe(INSIDE_THE_HOUSE)
    expect(mounted.session.canUndo()).toBe(false)
  })
})
