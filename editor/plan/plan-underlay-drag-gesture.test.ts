import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MOUSE,
  mountUnderlayPlan,
  ORIGIN,
  UNDERLAY_LEFT_PX,
} from './plan-underlay-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const RELEASED = { ...MOUSE, held: false }
const FINGER = { pointerType: 'touch', pointerId: 1, held: true }
const OTHER_FINGER = { pointerType: 'touch', pointerId: 2, held: true }
const DRAG = { x: 60, y: 40 }
// At the fixed zoom of 1, a screen pixel is a millimeter of the plan.
const TWO_PX = { x: 2, y: 0 }
const EIGHT_PX = { x: 8, y: 0 }
const ELSEWHERE = { x: 300, y: 300 }

describe('a drag of the selected underlay that the browser interrupts', () => {
  it('ends on a lost pointer capture with no command and the underlay painted back in place', async () => {
    const plan = await mountUnderlayPlan()
    plan.fire('pointerdown', ORIGIN)
    plan.fire('pointermove', DRAG)

    plan.interrupt('lostpointercapture')
    plan.fire('pointermove', { x: DRAG.x + 10, y: DRAG.y })
    plan.fire('pointerup', DRAG, RELEASED)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.paintedDx()).toBe(UNDERLAY_LEFT_PX)
  })
})

describe('the travel before a drag of the selected underlay starts', () => {
  it('moves nothing for a mouse release 2 px from the press', async () => {
    const plan = await mountUnderlayPlan()

    plan.fire('pointerdown', ORIGIN)
    plan.fire('pointermove', TWO_PX)
    plan.fire('pointerup', TWO_PX, RELEASED)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.paintedDx()).toBe(UNDERLAY_LEFT_PX)
  })

  it('moves nothing for a touch release 8 px from the press', async () => {
    const plan = await mountUnderlayPlan()

    plan.fire('pointerdown', ORIGIN, FINGER)
    plan.fire('pointermove', EIGHT_PX, FINGER)
    plan.fire('pointerup', EIGHT_PX, { ...FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual([])
  })
})

describe('a second finger during a drag of the selected underlay', () => {
  it('is ignored, and the first finger finishes the drag', async () => {
    const plan = await mountUnderlayPlan()
    plan.fire('pointerdown', ORIGIN, FINGER)
    plan.fire('pointermove', DRAG, FINGER)

    plan.fire('pointerdown', ELSEWHERE, OTHER_FINGER)
    plan.fire('pointermove', { x: 350, y: 300 }, OTHER_FINGER)
    plan.fire('pointerup', { x: 350, y: 300 }, { ...OTHER_FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual([])

    plan.fire('pointerup', DRAG, { ...FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual(['floor/move-underlay'])
    expect(plan.offset()).toEqual({ x: DRAG.x, y: -DRAG.y })
  })
})
