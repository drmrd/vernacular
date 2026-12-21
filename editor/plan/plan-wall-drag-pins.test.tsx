import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountDragPlan, readoutText, WALL_END, WALL_START } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const MOVE_COMMAND = 'floor/move-wall-endpoint'
const SECONDARY_BUTTON = 2
const NORTH_OF_END = { x: WALL_END.x, y: 1000 }
// At the fixed zoom of 0.08 pixels to the millimeter, 100 mm is 8 px and 125 mm is 10 px.
const EIGHT_PX_MM = 100
const TEN_PX_MM = 125
const FINGER = { pointerType: 'touch', pointerId: 1, held: true }

function endAt(dy: number) {
  return { x: WALL_END.x, y: dy }
}
const FAR_OUTSIDE_THE_PLAN = { x: 60000, y: 1000 }

describe('dragging an end of the selected wall under the Select tool', () => {
  it('moves the end to where the pointer is released, with one command', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(WALL_END)
    plan.dragTo(NORTH_OF_END)
    plan.release(NORTH_OF_END)

    expect(plan.dispatchedTypes()).toEqual([MOVE_COMMAND])
    expect(plan.wallEnd()).toEqual(NORTH_OF_END)
    expect(plan.project().floors[0]?.walls[0]?.start).toEqual(WALL_START)
  })

  it('shows the length and bearing of the wall from the press until the release', () => {
    const plan = mountDragPlan('wall')
    expect(readoutText()).toBeNull()

    plan.pressDown(WALL_END)
    expect(readoutText()).toBe('6.00 m 0°')
    plan.dragTo(NORTH_OF_END)
    expect(readoutText()).toBe('6.08 m 9°')

    plan.release(NORTH_OF_END)
    expect(readoutText()).toBeNull()
  })

  it('sends no command for a press and release at the end with no move between', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(WALL_END)
    plan.release(WALL_END)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.wallEnd()).toEqual(WALL_END)
  })

  it('takes a release outside the plan, where the pointer was captured, as the end', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(WALL_END)
    plan.dragTo(NORTH_OF_END)
    plan.release(FAR_OUTSIDE_THE_PLAN)

    expect(plan.wallEnd()).toEqual(FAR_OUTSIDE_THE_PLAN)
  })

  it('starts no drag from a press with the secondary button', () => {
    const plan = mountDragPlan('wall')
    const button = { button: SECONDARY_BUTTON }

    plan.pressDown(WALL_END, button)
    plan.dragTo(NORTH_OF_END, button)
    plan.release(NORTH_OF_END, button)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(readoutText()).toBeNull()
    expect(plan.wallEnd()).toEqual(WALL_END)
  })

  it('moves the whole wall, not one end, for a press on it away from both ends', () => {
    const plan = mountDragPlan('wall')
    const midWall = { x: WALL_END.x / 2, y: 0 }
    const northOfMidWall = { x: midWall.x, y: 1000 }

    plan.pressDown(midWall)
    plan.dragTo(northOfMidWall)
    plan.release(northOfMidWall)

    expect(plan.dispatchedTypes()).toEqual(['elements/translate'])
    expect(plan.project().floors[0]?.walls[0]?.start).toEqual({ x: WALL_START.x, y: 1000 })
    expect(plan.wallEnd()).toEqual({ x: WALL_END.x, y: 1000 })
  })

  it('moves the end for a mouse release 8 px from the press', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(WALL_END)
    plan.dragTo(endAt(EIGHT_PX_MM))
    plan.release(endAt(EIGHT_PX_MM))

    expect(plan.wallEnd()).toEqual(endAt(EIGHT_PX_MM))
  })

  it('moves the end for a touch release 10 px from the press', () => {
    const plan = mountDragPlan('wall')

    plan.fire('pointerdown', WALL_END, FINGER)
    plan.fire('pointermove', endAt(TEN_PX_MM), FINGER)
    plan.fire('pointerup', endAt(TEN_PX_MM), { ...FINGER, held: false })

    expect(plan.wallEnd()).toEqual(endAt(TEN_PX_MM))
  })
})
