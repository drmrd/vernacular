import { expect, it } from 'vitest'
import { WALL_CLICK_THRESHOLD_PX, pressBecameDrag } from './wall-press-gesture'

const PRESS = { x: 100, y: 100 }

it('treats travel below the click threshold as a click', () => {
  const current = { x: PRESS.x + WALL_CLICK_THRESHOLD_PX - 1, y: PRESS.y }

  expect(pressBecameDrag(PRESS, current)).toBe(false)
})

it('treats travel of exactly the click threshold as a drag, measured as straight-line distance', () => {
  expect(pressBecameDrag(PRESS, { x: PRESS.x, y: PRESS.y - WALL_CLICK_THRESHOLD_PX })).toBe(true)
})

it('treats travel above the click threshold as a drag', () => {
  const current = { x: PRESS.x + WALL_CLICK_THRESHOLD_PX + 1, y: PRESS.y }

  expect(pressBecameDrag(PRESS, current)).toBe(true)
})

it('adds up both axes, so a diagonal short of the threshold on each axis can still be a drag', () => {
  const each = WALL_CLICK_THRESHOLD_PX * 0.8

  expect(pressBecameDrag(PRESS, { x: PRESS.x + each, y: PRESS.y + each })).toBe(true)
})
