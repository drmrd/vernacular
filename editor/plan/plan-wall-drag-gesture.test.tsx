import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from '../elements/roof/roof-tool-plan-test-support'
import { loseCapture, mountDragPlan, readoutText, WALL_END } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const NORTH_OF_END = { x: WALL_END.x, y: 1000 }
// At the fixed zoom of 0.08 pixels to the millimeter, 25 mm is 2 px, 100 mm is 8 px.
const TWO_PX_MM = 25
const EIGHT_PX_MM = 100
const FINGER = { pointerType: 'touch', pointerId: 1, held: true }
const OTHER_FINGER = { pointerType: 'touch', pointerId: 2, held: true }

function endAt(dy: number) {
  return { x: WALL_END.x, y: dy }
}

describe('a drag of a wall end under the Select tool that the browser interrupts', () => {
  it.each([
    [
      'a pointer cancel',
      () => fireEvent(canvasOfPlan(), new MouseEvent('pointercancel', { bubbles: true })),
    ],
    ['a lost pointer capture', loseCapture],
  ])('ends on %s with no command, no readout, and the wall unmoved', (_name, interrupt) => {
    const plan = mountDragPlan('wall')
    plan.pressDown(WALL_END)
    plan.dragTo(NORTH_OF_END)

    interrupt()
    plan.release(NORTH_OF_END)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(readoutText()).toBeNull()
    expect(plan.wallEnd()).toEqual(WALL_END)
  })
})

describe('the travel before a drag of a wall end starts', () => {
  it('moves nothing for a mouse release 2 px from the press', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(WALL_END)
    plan.dragTo(endAt(TWO_PX_MM))
    plan.release(endAt(TWO_PX_MM))

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.wallEnd()).toEqual(WALL_END)
  })

  it('moves nothing for a touch release 8 px from the press', () => {
    const plan = mountDragPlan('wall')

    plan.fire('pointerdown', WALL_END, FINGER)
    plan.fire('pointermove', endAt(EIGHT_PX_MM), FINGER)
    plan.fire('pointerup', endAt(EIGHT_PX_MM), { ...FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.wallEnd()).toEqual(WALL_END)
  })
})

describe('a second finger during a drag of a wall end', () => {
  it('neither moves the end nor releases the drag, and the first finger finishes it', () => {
    const plan = mountDragPlan('wall')
    const elsewhere = { x: 3000, y: 3000 }
    plan.fire('pointerdown', WALL_END, FINGER)
    plan.fire('pointermove', NORTH_OF_END, FINGER)

    plan.fire('pointerdown', elsewhere, OTHER_FINGER)
    plan.fire('pointermove', { x: 3500, y: 3000 }, OTHER_FINGER)
    plan.fire('pointerup', { x: 3500, y: 3000 }, { ...OTHER_FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual([])

    plan.fire('pointerup', NORTH_OF_END, { ...FINGER, held: false })
    expect(plan.wallEnd()).toEqual(NORTH_OF_END)
    expect(plan.dispatchedTypes()).toEqual(['floor/move-wall-endpoint'])
  })
})
