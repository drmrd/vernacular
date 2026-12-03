import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { mountPlan, point } from './plan-view-wall-test-support'
import { worldToScreen } from './viewport'

const PLAN_OFFSET = 200
const START_MM = 0
const RELEASE_MM = 1000
const NEXT_CORNER_MM = 2000
const SHORT_TRAVEL_MM = 2

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function clientAt(worldX: number) {
  const at = worldToScreen(point(worldX), {
    scale: 1,
    offset: { x: PLAN_OFFSET, y: PLAN_OFFSET },
  })
  return { bubbles: true, clientX: at.x, clientY: at.y, button: 0 }
}

function dragFromTo(fromMm: number, toMm: number): void {
  const canvas = screen.getByLabelText('Floor plan') as HTMLCanvasElement
  canvas.setPointerCapture = () => {}
  canvas.releasePointerCapture = () => {}
  // jsdom has no PointerEvent, so mouse events carry the pointer coordinates, as the harness does.
  fireEvent(canvas, new MouseEvent('pointermove', clientAt(fromMm)))
  fireEvent(canvas, new MouseEvent('pointerdown', { ...clientAt(fromMm), buttons: 1 }))
  fireEvent(canvas, new MouseEvent('pointermove', { ...clientAt(toMm), buttons: 1 }))
  fireEvent(canvas, new MouseEvent('pointerup', clientAt(toMm)))
}

function undo(): void {
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
}

it('draws one wall from the press to the release, keeps the run open there, and undoes one wall at a time', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const plan = mountPlan([])

  dragFromTo(START_MM, RELEASE_MM)

  expect(plan.walls()).toHaveLength(1)
  expect(plan.walls()[0]?.start).toEqual(point(START_MM))
  expect(plan.lastWallEnd()?.x).toBeCloseTo(RELEASE_MM, 6)

  plan.clickAt(NEXT_CORNER_MM)
  expect(plan.walls()).toHaveLength(2)
  expect(plan.walls()[1]?.start.x).toBeCloseTo(RELEASE_MM, 6)

  undo()
  expect(plan.walls()).toHaveLength(1)
  undo()
  expect(plan.walls()).toHaveLength(0)
})

it('keeps the click behavior when the pointer moves less than the threshold before release', () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  const plan = mountPlan([])

  dragFromTo(START_MM, START_MM + SHORT_TRAVEL_MM)

  expect(plan.walls()).toHaveLength(0)

  plan.clickAt(NEXT_CORNER_MM)
  expect(plan.walls()).toHaveLength(1)
  expect(plan.walls()[0]?.start).toEqual(point(START_MM))
})
