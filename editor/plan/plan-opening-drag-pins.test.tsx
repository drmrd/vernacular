import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DOOR_CENTER, DOOR_WIDTH_MM, mountDragPlan, readoutText } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const SECONDARY_BUTTON = 2
const MOVE_COMMAND = 'floor/move-opening'
const RESIZE_COMMAND = 'floor/resize-opening-edge'
const ONE_METER = 1000
const FAR_OUTSIDE_THE_PLAN = { x: 60000, y: 0 }
const RIGHT_JAMB = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / 2, y: 0 }
const WIDER_BY_150 = { x: RIGHT_JAMB.x + 150, y: 0 }
const SLID_ONE_METER = { x: DOOR_CENTER.x + ONE_METER, y: 0 }

describe('dragging the selected door along its wall under the Select tool', () => {
  it('slides the door to where the pointer is released, with one command', () => {
    const plan = mountDragPlan('opening')

    plan.pressDown(DOOR_CENTER)
    plan.dragTo(SLID_ONE_METER)
    plan.release(SLID_ONE_METER)

    expect(plan.dispatchedTypes()).toEqual([MOVE_COMMAND])
    expect(plan.door().position).toBe(DOOR_CENTER.x + ONE_METER)
  })

  it('takes a release outside the plan, where the pointer was captured, as the end', () => {
    const plan = mountDragPlan('opening')

    plan.pressDown(DOOR_CENTER)
    plan.dragTo(SLID_ONE_METER)
    plan.release(FAR_OUTSIDE_THE_PLAN)

    expect(plan.dispatchedTypes()).toEqual([MOVE_COMMAND])
    expect(plan.door().position).not.toBe(DOOR_CENTER.x)
  })

  it('starts no drag from a press with the secondary button', () => {
    const plan = mountDragPlan('opening')
    const button = { button: SECONDARY_BUTTON }

    plan.pressDown(DOOR_CENTER, button)
    plan.dragTo(SLID_ONE_METER, button)
    plan.release(SLID_ONE_METER, button)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.door().position).toBe(DOOR_CENTER.x)
  })
})

describe('dragging a jamb of the selected door under the Select tool', () => {
  it('widens the door from the far jamb to where the pointer is released, with one command', () => {
    const plan = mountDragPlan('opening')

    plan.pressDown(RIGHT_JAMB)
    plan.dragTo(WIDER_BY_150)
    plan.release(WIDER_BY_150)

    expect(plan.dispatchedTypes()).toEqual([RESIZE_COMMAND])
    expect(plan.door().width).toBe(DOOR_WIDTH_MM + 150)
    expect(plan.door().position).toBe(DOOR_CENTER.x + 75)
  })

  it('shows the width of the door while the jamb is held, and clears it on release', () => {
    const plan = mountDragPlan('opening')
    expect(readoutText()).toBeNull()

    plan.pressDown(RIGHT_JAMB)
    plan.dragTo(WIDER_BY_150)
    expect(readoutText()).toBe('1.05 m')

    plan.release(WIDER_BY_150)
    expect(readoutText()).toBeNull()
  })
})

describe('pressing where a jamb of a door is while the door is not the selected element', () => {
  it('starts no jamb resize and leaves the door as it was, with no error from the press', () => {
    const errors: ErrorEvent[] = []
    const record = (event: ErrorEvent) => {
      event.preventDefault()
      errors.push(event)
    }
    window.addEventListener('error', record)
    const plan = mountDragPlan('wall')

    plan.pressDown(RIGHT_JAMB)
    plan.dragTo(WIDER_BY_150)
    expect(readoutText()).toBeNull()
    plan.release(WIDER_BY_150)

    expect(plan.dispatchedTypes()).not.toContain(RESIZE_COMMAND)
    window.removeEventListener('error', record)
    expect(errors.map((event) => event.message)).toEqual([])
    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
  })
})
