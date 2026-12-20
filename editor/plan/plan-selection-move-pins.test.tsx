import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountDragPlan, readoutText } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const TRANSLATE_COMMAND = 'elements/translate'
const SECONDARY_BUTTON = 2
// A point on the body of the wall, clear of its ends and of the door in it.
const ON_THE_WALL = { x: 4000, y: 0 }
const ONE_METER_NORTH = { x: 4000, y: 1000 }
const FAR_OUTSIDE_THE_PLAN = { x: 4000, y: 60000 }

describe('dragging the body of the selected wall under the Select tool', () => {
  it('moves the wall by the pointer displacement, with one command', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(ON_THE_WALL)
    plan.dragTo(ONE_METER_NORTH)
    plan.release(ONE_METER_NORTH)

    expect(plan.dispatchedTypes()).toEqual([TRANSLATE_COMMAND])
    expect(plan.project().floors[0]?.walls[0]).toMatchObject({
      start: { x: 0, y: 1000 },
      end: { x: 6000, y: 1000 },
    })
  })

  it('shows the displacement from the press until the release', () => {
    const plan = mountDragPlan('wall')
    expect(readoutText()).toBeNull()

    plan.pressDown(ON_THE_WALL)
    expect(readoutText()).toBe('0 mm 0°')
    plan.dragTo(ONE_METER_NORTH)
    expect(readoutText()).toBe('1.00 m 90°')

    plan.release(ONE_METER_NORTH)
    expect(readoutText()).toBeNull()
  })

  it('sends no command for a press and release at the same point', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(ON_THE_WALL)
    plan.release(ON_THE_WALL)

    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('takes a release outside the plan, where the pointer was captured, as the end', () => {
    const plan = mountDragPlan('wall')

    plan.pressDown(ON_THE_WALL)
    plan.dragTo(ONE_METER_NORTH)
    plan.release(FAR_OUTSIDE_THE_PLAN)

    expect(plan.dispatchedTypes()).toEqual([TRANSLATE_COMMAND])
    expect(plan.project().floors[0]?.walls[0]?.start.y).toBe(FAR_OUTSIDE_THE_PLAN.y)
  })

  it('starts no drag from a press with the secondary button', () => {
    const plan = mountDragPlan('wall')
    const button = { button: SECONDARY_BUTTON }

    plan.pressDown(ON_THE_WALL, button)
    plan.dragTo(ONE_METER_NORTH, button)
    plan.release(ONE_METER_NORTH, button)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(readoutText()).toBeNull()
  })
})
