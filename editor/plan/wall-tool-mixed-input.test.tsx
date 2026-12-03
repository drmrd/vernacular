import { cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { announcementRegion, mountPlan, point, press } from './plan-view-wall-test-support'

const FIRST_CORNER_MM = 0
const SECOND_CORNER_MM = 1000
const THIRD_CORNER_MM = 2000
const FOURTH_CORNER_MM = 3000

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function mountOnEmptyFloor() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  return mountPlan([])
}

it('draws a wall from a corner dropped by Enter to the next click', () => {
  const plan = mountOnEmptyFloor()

  press('Enter')
  plan.clickAt(SECOND_CORNER_MM)

  expect(plan.walls()).toHaveLength(1)
  expect(plan.walls()[0]?.start).toEqual(point(FIRST_CORNER_MM))
  expect(plan.lastWallEnd()?.x).toBeCloseTo(SECOND_CORNER_MM, 6)
})

it('steps a mixed run back one placed wall per Backspace', () => {
  const plan = mountOnEmptyFloor()
  press('Enter')
  plan.clickAt(SECOND_CORNER_MM)
  plan.clickAt(THIRD_CORNER_MM)
  expect(plan.walls()).toHaveLength(2)

  press('Backspace')
  expect(plan.walls()).toHaveLength(1)
  press('Backspace')
  expect(plan.walls()).toHaveLength(0)

  plan.clickAt(FOURTH_CORNER_MM)
  expect(plan.walls()).toHaveLength(1)
  expect(plan.walls()[0]?.start).toEqual(point(FIRST_CORNER_MM))
})

it('ends a run the keyboard started when the pointer double-clicks', () => {
  const plan = mountOnEmptyFloor()
  press('Enter')
  plan.clickAt(SECOND_CORNER_MM)
  expect(plan.walls()).toHaveLength(1)

  plan.doubleClickAt(SECOND_CORNER_MM)
  plan.clickAt(THIRD_CORNER_MM)

  expect(plan.walls()).toHaveLength(1)
})

it('cancels a mixed run with one Escape, announces it once, and leaves the next Escape alone', () => {
  const plan = mountOnEmptyFloor()
  press('Enter')
  plan.clickAt(SECOND_CORNER_MM)
  expect(plan.walls()).toHaveLength(1)

  const firstEscapeLeftUnclaimed = press('Escape')
  expect(firstEscapeLeftUnclaimed).toBe(false)
  expect(announcementRegion()).toHaveTextContent(/^Wall run cancelled$/)

  const secondEscapeLeftUnclaimed = press('Escape')
  expect(secondEscapeLeftUnclaimed).toBe(true)
})
