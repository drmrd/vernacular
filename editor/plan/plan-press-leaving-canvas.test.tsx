import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from '../elements/roof/roof-tool-plan-test-support'
import { mountDragPlan, WALL_END } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const POINTER_ID = 1
const HELD = { pointerType: 'mouse', pointerId: POINTER_ID, held: true }
const RELEASED = { ...HELD, held: false }
const NORTH_OF_END = { x: WALL_END.x, y: 1000 }
// At the fixed zoom of 0.08 pixels to the millimeter, 25 mm is 2 px.
const TWO_PX_MM = 25
const FLICK_TARGET = { x: WALL_END.x + 5000, y: 1000 }

function mountWithCaptureSpy() {
  const plan = mountDragPlan('wall')
  const setPointerCapture = vi.fn()
  canvasOfPlan().setPointerCapture = setPointerCapture
  return { plan, setPointerCapture }
}

describe('a press on a wall end that leaves the plan canvas before it is a drag', () => {
  it('is captured for its pointer, and its release outside under 4 px sends no command', () => {
    const { plan, setPointerCapture } = mountWithCaptureSpy()
    const justOutside = { x: WALL_END.x, y: TWO_PX_MM }

    plan.fire('pointerdown', WALL_END, HELD)
    plan.fire('pointerout', WALL_END, HELD)
    plan.fire('pointerup', justOutside, RELEASED)

    expect(setPointerCapture).toHaveBeenCalledWith(POINTER_ID)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves the plan ready to drag the same end with the next press', () => {
    const { plan } = mountWithCaptureSpy()
    plan.fire('pointerdown', WALL_END, HELD)
    plan.fire('pointerout', WALL_END, HELD)
    plan.fire('pointerup', WALL_END, RELEASED)

    plan.fire('pointerdown', WALL_END, HELD)
    plan.fire('pointermove', NORTH_OF_END, HELD)
    plan.fire('pointerup', NORTH_OF_END, RELEASED)

    expect(plan.dispatchedTypes()).toEqual(['floor/move-wall-endpoint'])
    expect(plan.wallEnd()).toEqual(NORTH_OF_END)
  })

  it('still drags when the first move after the leave is far from the press', () => {
    const { plan } = mountWithCaptureSpy()

    plan.fire('pointerdown', WALL_END, HELD)
    plan.fire('pointerout', WALL_END, HELD)
    plan.fire('pointermove', FLICK_TARGET, HELD)
    plan.fire('pointerup', FLICK_TARGET, RELEASED)

    expect(plan.dispatchedTypes()).toEqual(['floor/move-wall-endpoint'])
    expect(plan.wallEnd()).toEqual(FLICK_TARGET)
  })
})
