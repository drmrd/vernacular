import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { mountPlan, point } from './plan-view-wall-test-support'
import { worldToScreen } from './viewport'

const PLAN_OFFSET = 200
const START_MM = 0
const DRAG_END_MM = 1000
const OTHER_FINGER_MM = 3000
const NEXT_CORNER_MM = 2000

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function mountEmptyPlan() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  return mountPlan([])
}

interface Finger {
  readonly pointerId: number
  readonly held: boolean
}

const FIRST_DOWN: Finger = { pointerId: 1, held: true }
const FIRST_UP: Finger = { pointerId: 1, held: false }
const SECOND_DOWN: Finger = { pointerId: 2, held: true }
const SECOND_UP: Finger = { pointerId: 2, held: false }

function touchAt(type: string, worldX: number, { pointerId, held }: Finger): void {
  const canvas = screen.getByLabelText('Floor plan') as HTMLCanvasElement
  canvas.setPointerCapture = () => {}
  canvas.releasePointerCapture = () => {}
  const at = worldToScreen(point(worldX), { scale: 1, offset: { x: PLAN_OFFSET, y: PLAN_OFFSET } })
  const event = new MouseEvent(type, {
    bubbles: true,
    clientX: at.x,
    clientY: at.y,
    button: 0,
    buttons: held ? 1 : 0,
  })
  Object.defineProperty(event, 'pointerType', { value: 'touch' })
  Object.defineProperty(event, 'pointerId', { value: pointerId })
  fireEvent(canvas, event)
}

it('places nothing when the browser takes the pointer capture during a drag, and draws from the press corner next', () => {
  const plan = mountEmptyPlan()
  touchAt('pointermove', START_MM, FIRST_UP)
  touchAt('pointerdown', START_MM, FIRST_DOWN)
  touchAt('pointermove', DRAG_END_MM, FIRST_DOWN)

  const lostCapture = new MouseEvent('lostpointercapture', { bubbles: true })
  Object.defineProperty(lostCapture, 'pointerId', { value: FIRST_DOWN.pointerId })
  fireEvent(screen.getByLabelText('Floor plan'), lostCapture)
  touchAt('pointerup', DRAG_END_MM, FIRST_UP)
  expect(plan.walls()).toHaveLength(0)

  touchAt('pointermove', NEXT_CORNER_MM, FIRST_UP)
  touchAt('pointerdown', NEXT_CORNER_MM, FIRST_DOWN)
  touchAt('pointerup', NEXT_CORNER_MM, FIRST_UP)
  expect(plan.walls()).toHaveLength(1)
  expect(plan.walls()[0]?.start).toEqual(point(START_MM))
})

it('ignores a second finger during a drag and draws the wall to where the first finger lifts', () => {
  const plan = mountEmptyPlan()
  touchAt('pointermove', START_MM, FIRST_UP)
  touchAt('pointerdown', START_MM, FIRST_DOWN)
  touchAt('pointermove', DRAG_END_MM, FIRST_DOWN)

  touchAt('pointerdown', OTHER_FINGER_MM, SECOND_DOWN)
  touchAt('pointermove', OTHER_FINGER_MM, SECOND_DOWN)
  touchAt('pointerup', OTHER_FINGER_MM, SECOND_UP)
  expect(plan.walls()).toHaveLength(0)

  touchAt('pointerup', DRAG_END_MM, FIRST_UP)
  expect(plan.walls()).toHaveLength(1)
  expect(plan.walls()[0]?.start).toEqual(point(START_MM))
  expect(plan.lastWallEnd()?.x).toBeCloseTo(DRAG_END_MM, 6)
})
