import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from '../elements/roof/roof-tool-plan-test-support'
import { mountDragPlan, WALL_END, WALL_START } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const HELD = { pointerType: 'mouse', pointerId: 1, held: true }
const RELEASED = { ...HELD, held: false }
const NORTH_OF_END = { x: WALL_END.x, y: 1000 }
const NORTH_OF_START = { x: WALL_START.x, y: 1000 }
// A plan point on no element.
const EMPTY_PLAN = { x: 3000, y: 6000 }

/** A drag of the wall end whose release never came, then a press by the same pointer with no move. */
function pressAfterALostRelease(at: { x: number; y: number }) {
  const plan = mountDragPlan('wall')
  canvasOfPlan().setPointerCapture = vi.fn()
  plan.fire('pointerdown', WALL_END, HELD)
  plan.fire('pointermove', NORTH_OF_END, HELD)
  plan.fire('pointerdown', at, HELD)
  return plan
}

describe('a press by the pointer that still holds a drag whose release never came', () => {
  it('cancels the old drag, so that its release commits nothing', () => {
    const plan = pressAfterALostRelease(EMPTY_PLAN)

    plan.fire('pointerup', EMPTY_PLAN, RELEASED)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.wallEnd()).toEqual(WALL_END)
  })

  it('starts a drag of its own, which moves only what it grabbed', () => {
    const plan = pressAfterALostRelease(WALL_START)

    plan.fire('pointermove', NORTH_OF_START, HELD)
    plan.fire('pointerup', NORTH_OF_START, RELEASED)

    expect(plan.dispatchedTypes()).toEqual(['floor/move-wall-endpoint'])
    expect(plan.project().floors[0]!.walls[0]!.start).toEqual(NORTH_OF_START)
    expect(plan.wallEnd()).toEqual(WALL_END)
  })
})
