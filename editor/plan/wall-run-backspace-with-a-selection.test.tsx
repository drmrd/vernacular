import { act, cleanup } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { addWall, createWall, type ElementRef } from '../../core'
import {
  announcementRegion,
  GROUND,
  mountPlan,
  NEWER_CHANGE,
  point,
  press,
} from './plan-view-wall-test-support'

const APART_MM = 2000
const APART_SPAN = [5000, 6000]
const ELSEWHERE_SPAN = [8000, 9000]
const HELD_REPEATS = 3
const SELECTED: ElementRef = { kind: 'wall', id: 'apart' }

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The plan under the wall tool, with one wall that stands apart from where a run is drawn. */
function mountBesideAWall() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const [start, end] = APART_SPAN.map((x) => point(x, APART_MM))
  const plan = mountPlan([createWall(start!, end!, { id: SELECTED.id })])
  return {
    ...plan,
    /** A selection made outside the plan, as a click in the view beside it makes one. */
    selectTheWallApart() {
      act(() => plan.selection.select(SELECTED))
    },
    /** A change to the story that the run did not make. */
    addAWallElsewhere() {
      const [start, end] = ELSEWHERE_SPAN.map((x) => point(x, APART_MM))
      act(() => {
        plan.session.dispatch(addWall(GROUND, start!, end!))
      })
    },
    xSpans: () => plan.walls().map((wall) => [Math.round(wall.start.x), Math.round(wall.end.x)]),
  }
}

it('takes the last wall of an open run back with Backspace and keeps the selected element', () => {
  const plan = mountBesideAWall()
  for (const x of [0, 1000, 2000]) plan.clickAt(x)
  plan.selectTheWallApart()

  press('Backspace')

  expect(plan.xSpans()).toEqual([APART_SPAN, [0, 1000]])
  expect(plan.selection.getSelectedElements()).toEqual([SELECTED])
})

it('ends a run that has no wall yet with Backspace and keeps the selected element', () => {
  const plan = mountBesideAWall()
  plan.clickAt(0)
  plan.selectTheWallApart()

  press('Backspace')
  plan.clickAt(1000)

  expect(plan.xSpans()).toEqual([APART_SPAN])
  expect(plan.selection.getSelectedElements()).toEqual([SELECTED])
})

it('keeps the selected element when Backspace is held past the end of the run', () => {
  const plan = mountBesideAWall()
  for (const x of [0, 1000]) plan.clickAt(x)
  plan.selectTheWallApart()

  press('Backspace')
  for (let count = 0; count < HELD_REPEATS; count += 1) press('Backspace', { repeat: true })

  expect(plan.xSpans()).toEqual([APART_SPAN])
  expect(plan.selection.getSelectedElements()).toEqual([SELECTED])
})

it('keeps the selected element, and says why, when the open run cannot take its wall back', () => {
  const plan = mountBesideAWall()
  for (const x of [0, 1000]) plan.clickAt(x)
  plan.addAWallElsewhere()
  plan.selectTheWallApart()

  press('Backspace')

  expect(plan.xSpans()).toEqual([APART_SPAN, [0, 1000], ELSEWHERE_SPAN])
  expect(plan.selection.getSelectedElements()).toEqual([SELECTED])
  expect(announcementRegion()).toHaveTextContent(NEWER_CHANGE)
})

it('removes the selected element with a new press of Backspace after a run has ended', () => {
  const plan = mountBesideAWall()
  plan.clickAt(0)
  plan.selectTheWallApart()
  press('Backspace')

  press('Backspace')

  expect(plan.walls()).toEqual([])
  expect(plan.selection.getSelectedElements()).toEqual([])
})

it('removes the selected element with Backspace when no run is open', () => {
  const plan = mountBesideAWall()
  plan.selectTheWallApart()

  press('Backspace')

  expect(plan.walls()).toEqual([])
  expect(plan.selection.getSelectedElements()).toEqual([])
})
