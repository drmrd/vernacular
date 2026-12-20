import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from '../elements/roof/roof-tool-plan-test-support'
import { mountDragPlan, WALL_END } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const FINGER = { pointerType: 'touch', pointerId: 1, held: true }
const OTHER_FINGER = { pointerType: 'touch', pointerId: 2, held: true }
const WALL_MIDDLE = { x: 3000, y: 0 }
const NORTH_OF_MIDDLE = { x: 3000, y: 1000 }
const NORTH_OF_END = { x: WALL_END.x, y: 1000 }
// A plan point on no element, where a tap by itself would clear the selection.
const EMPTY_PLAN = { x: 3000, y: 6000 }
const SELECTED_WALL = 'wall:wall-a'

function mountWithFingerOneDragging() {
  const plan = mountDragPlan('wall')
  canvasOfPlan().setPointerCapture = vi.fn()
  plan.fire('pointerdown', WALL_END, FINGER)
  plan.fire('pointermove', NORTH_OF_END, FINGER)
  return plan
}

describe('a second finger pressing the end of the wall that the first finger moves by its middle', () => {
  it('does not start an end drag, and sends no command for its release', () => {
    const plan = mountDragPlan('wall')
    canvasOfPlan().setPointerCapture = vi.fn()
    plan.fire('pointerdown', WALL_MIDDLE, FINGER)
    plan.fire('pointermove', NORTH_OF_MIDDLE, FINGER)

    plan.fire('pointerdown', WALL_END, OTHER_FINGER)
    plan.fire('pointermove', NORTH_OF_END, OTHER_FINGER)
    plan.fire('pointerup', NORTH_OF_END, { ...OTHER_FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual([])
  })
})

describe('a second finger pressing the plan while the first drags a wall end under the Select tool', () => {
  it('does not select or clear anything with a tap on empty plan', () => {
    const plan = mountWithFingerOneDragging()

    plan.fire('pointerdown', EMPTY_PLAN, OTHER_FINGER)
    plan.fire('pointerup', EMPTY_PLAN, { ...OTHER_FINGER, held: false })

    expect(plan.selection.getSelectedIds()).toEqual(new Set([SELECTED_WALL]))
  })

  it('does not start a marquee, a pan, or a second drag, and sends no command', () => {
    const plan = mountWithFingerOneDragging()
    const further = { x: EMPTY_PLAN.x + 2000, y: EMPTY_PLAN.y }

    plan.fire('pointerdown', EMPTY_PLAN, OTHER_FINGER)
    plan.fire('pointermove', further, OTHER_FINGER)
    plan.fire('pointerup', further, { ...OTHER_FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.selection.getSelectedIds()).toEqual(new Set([SELECTED_WALL]))
  })

  it('leaves the first finger to finish its drag with one command', () => {
    const plan = mountWithFingerOneDragging()
    plan.fire('pointerdown', EMPTY_PLAN, OTHER_FINGER)
    plan.fire('pointerup', EMPTY_PLAN, { ...OTHER_FINGER, held: false })

    plan.fire('pointerup', NORTH_OF_END, { ...FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual(['floor/move-wall-endpoint'])
    expect(plan.wallEnd()).toEqual(NORTH_OF_END)
  })
})
