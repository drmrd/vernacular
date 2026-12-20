import { cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { WALL_TOUCH_CLICK_THRESHOLD_PX } from './wall-press-gesture'
import { mountPlan, point, press } from './plan-view-wall-test-support'
import { worldToScreen } from './viewport'

const PLAN_OFFSET = 200
const START_MM = 0
const RELEASE_MM = 1000
const NEXT_CORNER_MM = 2000
const FAR_CORNER_MM = 6000
const SHORT_TRAVEL_MM = 2

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const MOUSE_POINTER_ID = 1

/** A pointer event of the mouse; a browser sends the pointer id on every one. */
function mousePointer(type: string, init: MouseEventInit): MouseEvent {
  const event = new MouseEvent(type, init)
  Object.defineProperty(event, 'pointerId', { value: MOUSE_POINTER_ID })
  return event
}

function clientAt(worldX: number, worldY = 0) {
  const at = worldToScreen(point(worldX, worldY), {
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
  fireEvent(canvas, mousePointer('pointermove', clientAt(fromMm)))
  fireEvent(canvas, mousePointer('pointerdown', { ...clientAt(fromMm), buttons: 1 }))
  fireEvent(canvas, mousePointer('pointermove', { ...clientAt(toMm), buttons: 1 }))
  fireEvent(canvas, mousePointer('pointerup', clientAt(toMm)))
}

function pressAt(worldX: number, worldY = 0): void {
  const canvas = screen.getByLabelText('Floor plan') as HTMLCanvasElement
  canvas.setPointerCapture = () => {}
  canvas.releasePointerCapture = () => {}
  fireEvent(canvas, mousePointer('pointermove', clientAt(worldX, worldY)))
  fireEvent(canvas, mousePointer('pointerdown', { ...clientAt(worldX, worldY), buttons: 1 }))
}

function dragTo(worldX: number, worldY = 0): void {
  const canvas = screen.getByLabelText('Floor plan')
  fireEvent(canvas, mousePointer('pointermove', { ...clientAt(worldX, worldY), buttons: 1 }))
}

function releaseAt(worldX: number, worldY = 0): void {
  fireEvent(
    screen.getByLabelText('Floor plan'),
    mousePointer('pointerup', clientAt(worldX, worldY)),
  )
}

function clickAt(worldX: number, worldY = 0): void {
  pressAt(worldX, worldY)
  releaseAt(worldX, worldY)
}

function mountEmptyPlan() {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  return mountPlan([])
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

it.each([
  ['Escape cancels the run', () => press('Escape')],
  ['Enter ends the run', () => press('Enter')],
])('places nothing on release after %s during a drag', (_name, interrupt) => {
  const plan = mountEmptyPlan()
  clickAt(START_MM)
  pressAt(RELEASE_MM)
  dragTo(NEXT_CORNER_MM)

  interrupt()
  dragTo(NEXT_CORNER_MM + RELEASE_MM)
  const wallsBeforeRelease = plan.allWallCount()
  releaseAt(NEXT_CORNER_MM + RELEASE_MM)
  clickAt(FAR_CORNER_MM)

  // A release that started a run would let this click draw a wall.
  expect(plan.allWallCount()).toBe(wallsBeforeRelease)
})

it('places nothing on release after the tool changes during a drag', () => {
  const plan = mountEmptyPlan()
  clickAt(START_MM)
  pressAt(RELEASE_MM)
  dragTo(NEXT_CORNER_MM)

  plan.changeTool()
  dragTo(NEXT_CORNER_MM + RELEASE_MM)
  dragTo(NEXT_CORNER_MM + RELEASE_MM)
  const wallsBeforeRelease = plan.allWallCount()
  releaseAt(NEXT_CORNER_MM + RELEASE_MM)
  clickAt(FAR_CORNER_MM)

  // A release that started a run would let this click draw a wall.
  expect(plan.allWallCount()).toBe(wallsBeforeRelease)
})

it('places nothing on release after the floor changes during a drag', () => {
  const plan = mountEmptyPlan()
  clickAt(START_MM)
  pressAt(RELEASE_MM)
  dragTo(NEXT_CORNER_MM)

  plan.changeFloor()
  dragTo(NEXT_CORNER_MM + RELEASE_MM)
  const wallsBeforeRelease = plan.allWallCount()
  releaseAt(NEXT_CORNER_MM + RELEASE_MM)
  clickAt(FAR_CORNER_MM)

  // A release that started a run would let this click draw a wall.
  expect(plan.allWallCount()).toBe(wallsBeforeRelease)
})

it('places nothing when a drag returns to its own press corner, and keeps the run open', () => {
  const plan = mountEmptyPlan()
  clickAt(START_MM)
  pressAt(RELEASE_MM)
  expect(plan.walls()).toHaveLength(1)

  dragTo(NEXT_CORNER_MM)
  dragTo(RELEASE_MM)
  releaseAt(RELEASE_MM)
  expect(plan.walls()).toHaveLength(1)

  clickAt(NEXT_CORNER_MM)
  expect(plan.walls()).toHaveLength(2)
  expect(plan.walls()[1]?.start.x).toBeCloseTo(RELEASE_MM, 6)
})

it('closes the loop when a drag is released on the first corner of a run of three or more corners', () => {
  const plan = mountEmptyPlan()
  clickAt(START_MM, START_MM)
  clickAt(RELEASE_MM, START_MM)
  clickAt(RELEASE_MM, RELEASE_MM)
  pressAt(START_MM, RELEASE_MM)
  dragTo(START_MM, RELEASE_MM / 2)
  releaseAt(START_MM, START_MM)

  expect(plan.walls()).toHaveLength(4)
  expect(plan.lastWallEnd()).toEqual(point(START_MM))

  clickAt(NEXT_CORNER_MM)
  expect(plan.walls()).toHaveLength(4)
})

it('draws from the release corner when the keys follow a drag', () => {
  const plan = mountEmptyPlan()
  dragFromTo(START_MM, RELEASE_MM)

  press('ArrowRight')
  press('Enter')

  expect(plan.walls()).toHaveLength(2)
  expect(plan.walls()[1]?.start.x).toBeCloseTo(RELEASE_MM, 6)
  expect(plan.walls()[1]?.end.x).toBeGreaterThan(RELEASE_MM)
})

it('starts no drag from a press that closed the loop', () => {
  const plan = mountEmptyPlan()
  clickAt(START_MM, START_MM)
  clickAt(RELEASE_MM, START_MM)
  clickAt(RELEASE_MM, RELEASE_MM)
  pressAt(START_MM, START_MM)
  const wallsAfterPress = plan.allWallCount()

  dragTo(NEXT_CORNER_MM)
  releaseAt(NEXT_CORNER_MM)

  expect(plan.allWallCount()).toBe(wallsAfterPress)
})

it('places nothing on release once the tool is no longer the wall tool', () => {
  const plan = mountEmptyPlan()
  pressAt(START_MM)
  dragTo(RELEASE_MM)

  plan.changeTool()
  releaseAt(RELEASE_MM)
  plan.changeTool('draw-wall')
  clickAt(NEXT_CORNER_MM)

  expect(plan.allWallCount()).toBe(0)
})

// The press sits just below a grid line so that any travel in range still snaps to the next one.
const JUST_BELOW_SNAP_MM = 46
const BETWEEN_THRESHOLDS_PX = WALL_TOUCH_CLICK_THRESHOLD_PX - 2

function pointerEvent(type: string, init: MouseEventInit, pointerType: string): MouseEvent {
  const event = mousePointer(type, init)
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  return event
}

function pointerDrag(pointerType: string, travelPx: number): void {
  const canvas = screen.getByLabelText('Floor plan') as HTMLCanvasElement
  canvas.setPointerCapture = () => {}
  canvas.releasePointerCapture = () => {}
  const to = JUST_BELOW_SNAP_MM + travelPx
  fireEvent(canvas, pointerEvent('pointermove', clientAt(JUST_BELOW_SNAP_MM), pointerType))
  fireEvent(
    canvas,
    pointerEvent('pointerdown', { ...clientAt(JUST_BELOW_SNAP_MM), buttons: 1 }, pointerType),
  )
  fireEvent(canvas, pointerEvent('pointermove', { ...clientAt(to), buttons: 1 }, pointerType))
  fireEvent(canvas, pointerEvent('pointerup', clientAt(to), pointerType))
}

it.each(['touch', 'pen'])(
  'treats a %s press that moves past the mouse threshold but not the touch one as a click',
  (pointerType) => {
    const plan = mountEmptyPlan()

    pointerDrag(pointerType, BETWEEN_THRESHOLDS_PX)

    expect(plan.walls()).toHaveLength(0)
  },
)

it('draws a wall from a touch press that moves past the touch threshold', () => {
  const plan = mountEmptyPlan()

  pointerDrag('touch', WALL_TOUCH_CLICK_THRESHOLD_PX + 1)

  expect(plan.walls()).toHaveLength(1)
})

it('places nothing on a pointercancel during a drag, keeps the press corner, and draws from it next', () => {
  const plan = mountEmptyPlan()
  pressAt(START_MM)
  dragTo(RELEASE_MM)

  fireEvent(
    screen.getByLabelText('Floor plan'),
    mousePointer('pointercancel', clientAt(RELEASE_MM)),
  )
  expect(plan.walls()).toHaveLength(0)

  clickAt(NEXT_CORNER_MM)
  expect(plan.walls()).toHaveLength(1)
  expect(plan.walls()[0]?.start).toEqual(point(START_MM))
})
