import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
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
const SECONDARY = { ...MOUSE, button: 2 }
const DRAG = { x: 60, y: 40 }
const FAR_OUTSIDE_THE_PLAN = { x: 5000, y: 40 }

it('moves the selected underlay by the pointer displacement, with one command', async () => {
  const plan = await mountUnderlayPlan()

  plan.fire('pointerdown', ORIGIN)
  plan.fire('pointermove', DRAG)
  plan.fire('pointerup', DRAG, RELEASED)

  expect(plan.dispatchedTypes()).toEqual(['floor/move-underlay'])
  expect(plan.offset()).toEqual({ x: DRAG.x, y: -DRAG.y })
})

it('paints the underlay at its live offset before the release', async () => {
  const plan = await mountUnderlayPlan()

  plan.fire('pointerdown', ORIGIN)
  plan.fire('pointermove', DRAG)

  expect(plan.paintedDx()).toBe(UNDERLAY_LEFT_PX + DRAG.x)
  expect(plan.dispatchedTypes()).toEqual([])
})

it('sends no command for a press and release at the same point', async () => {
  const plan = await mountUnderlayPlan()

  plan.fire('pointerdown', ORIGIN)
  plan.fire('pointerup', ORIGIN, RELEASED)

  expect(plan.dispatchedTypes()).toEqual([])
})

it('takes a release outside the plan, where the pointer was captured, as the end', async () => {
  const plan = await mountUnderlayPlan()

  plan.fire('pointerdown', ORIGIN)
  plan.fire('pointermove', DRAG)
  plan.fire('pointerup', FAR_OUTSIDE_THE_PLAN, RELEASED)

  expect(plan.offset()?.x).toBe(FAR_OUTSIDE_THE_PLAN.x)
})

it('starts no drag from a press with the secondary button', async () => {
  const plan = await mountUnderlayPlan()

  plan.fire('pointerdown', ORIGIN, SECONDARY)
  plan.fire('pointermove', DRAG, SECONDARY)
  plan.fire('pointerup', DRAG, { ...SECONDARY, held: false })

  expect(plan.dispatchedTypes()).toEqual([])
  expect(plan.paintedDx()).toBe(UNDERLAY_LEFT_PX)
})

it('ends on a pointer cancel with no command and the underlay painted back in place', async () => {
  const plan = await mountUnderlayPlan()
  plan.fire('pointerdown', ORIGIN)
  plan.fire('pointermove', DRAG)

  fireEvent(plan.canvas, new MouseEvent('pointercancel', { bubbles: true }))
  plan.fire('pointermove', { x: DRAG.x + 10, y: DRAG.y })
  plan.fire('pointerup', DRAG, RELEASED)

  expect(plan.dispatchedTypes()).toEqual([])
  expect(plan.paintedDx()).toBe(UNDERLAY_LEFT_PX)
})
