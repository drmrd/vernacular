import { expect, it } from 'vitest'
import { MOUSE_DRAG_THRESHOLD_PX, TOUCH_DRAG_THRESHOLD_PX, pressBecameDrag } from './drag-threshold'

const PRESS = { x: 100, y: 100 }

it('treats travel below the click threshold as a click', () => {
  const current = { x: PRESS.x + MOUSE_DRAG_THRESHOLD_PX - 1, y: PRESS.y }

  expect(pressBecameDrag(PRESS, current, 'mouse')).toBe(false)
})

it('treats travel of exactly the click threshold as a drag, measured as straight-line distance', () => {
  expect(
    pressBecameDrag(PRESS, { x: PRESS.x, y: PRESS.y - MOUSE_DRAG_THRESHOLD_PX }, 'mouse'),
  ).toBe(true)
})

it('treats travel above the click threshold as a drag', () => {
  const current = { x: PRESS.x + MOUSE_DRAG_THRESHOLD_PX + 1, y: PRESS.y }

  expect(pressBecameDrag(PRESS, current, 'mouse')).toBe(true)
})

it('adds up both axes, so a diagonal short of the threshold on each axis can still be a drag', () => {
  const each = MOUSE_DRAG_THRESHOLD_PX * 0.8

  expect(pressBecameDrag(PRESS, { x: PRESS.x + each, y: PRESS.y + each }, 'mouse')).toBe(true)
})

it.each(['touch', 'pen'])('gives %s presses the larger touch threshold', (pointerType) => {
  const at = (travel: number) => ({ x: PRESS.x + travel, y: PRESS.y })

  expect(pressBecameDrag(PRESS, at(TOUCH_DRAG_THRESHOLD_PX - 1), pointerType)).toBe(false)
  expect(pressBecameDrag(PRESS, at(TOUCH_DRAG_THRESHOLD_PX), pointerType)).toBe(true)
  expect(pressBecameDrag(PRESS, at(TOUCH_DRAG_THRESHOLD_PX + 1), pointerType)).toBe(true)
})

it('keeps travel between the mouse and touch thresholds a click for touch but a drag for a mouse', () => {
  const current = { x: PRESS.x + MOUSE_DRAG_THRESHOLD_PX + 1, y: PRESS.y }

  expect(pressBecameDrag(PRESS, current, 'mouse')).toBe(true)
  expect(pressBecameDrag(PRESS, current, 'touch')).toBe(false)
})

it.each(['', 'unknown'])('uses the mouse threshold for the pointer type "%s"', (pointerType) => {
  const at = (travel: number) => ({ x: PRESS.x + travel, y: PRESS.y })

  expect(pressBecameDrag(PRESS, at(MOUSE_DRAG_THRESHOLD_PX - 1), pointerType)).toBe(false)
  expect(pressBecameDrag(PRESS, at(MOUSE_DRAG_THRESHOLD_PX), pointerType)).toBe(true)
})
