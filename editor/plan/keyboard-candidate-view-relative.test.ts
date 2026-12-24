import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { nudgeCandidateInView } from './keyboard-candidate'

const STEP = 100
const origin: Point = { x: 0, y: 0 }

const NORTH: Point = { x: 0, y: 1 }
const EAST: Point = { x: 1, y: 0 }
const SOUTH: Point = { x: 0, y: -1 }
const WEST: Point = { x: -1, y: 0 }

/** Where each arrow moves the candidate when the camera looks along `forward`, in plan. */
function movesFacing(forward: Point) {
  return {
    up: nudgeCandidateInView(origin, 'ArrowUp', STEP, forward),
    down: nudgeCandidateInView(origin, 'ArrowDown', STEP, forward),
    left: nudgeCandidateInView(origin, 'ArrowLeft', STEP, forward),
    right: nudgeCandidateInView(origin, 'ArrowRight', STEP, forward),
  }
}

describe('nudgeCandidateInView', () => {
  it('moves the candidate as the plan does when the camera looks plan north', () => {
    expect(movesFacing(NORTH)).toEqual({
      up: { x: 0, y: STEP },
      down: { x: 0, y: -STEP },
      left: { x: -STEP, y: 0 },
      right: { x: STEP, y: 0 },
    })
  })

  it('moves the candidate away from the camera for ArrowUp and to its right for ArrowRight when the camera looks plan south', () => {
    expect(movesFacing(SOUTH)).toEqual({
      up: { x: 0, y: -STEP },
      down: { x: 0, y: STEP },
      left: { x: STEP, y: 0 },
      right: { x: -STEP, y: 0 },
    })
  })

  it('turns the arrows a quarter turn each way for a camera that looks plan east or plan west', () => {
    expect(movesFacing(EAST)).toEqual({
      up: { x: STEP, y: 0 },
      down: { x: -STEP, y: 0 },
      left: { x: 0, y: STEP },
      right: { x: 0, y: -STEP },
    })
    expect(movesFacing(WEST)).toEqual({
      up: { x: -STEP, y: 0 },
      down: { x: STEP, y: 0 },
      left: { x: 0, y: -STEP },
      right: { x: 0, y: STEP },
    })
  })

  it('moves along the plan axis nearest to the way the camera looks, whatever the length of the direction', () => {
    expect(nudgeCandidateInView(origin, 'ArrowUp', STEP, { x: 300, y: -120 })).toEqual({
      x: STEP,
      y: 0,
    })
    expect(nudgeCandidateInView(origin, 'ArrowRight', STEP, { x: -0.1, y: 0.9 })).toEqual({
      x: STEP,
      y: 0,
    })
  })

  it('gives a camera that looks exactly between two axes to the north-south axis', () => {
    expect(movesFacing({ x: 1, y: 1 }).up).toEqual({ x: 0, y: STEP })
    expect(movesFacing({ x: 1, y: -1 }).up).toEqual({ x: 0, y: -STEP })
    expect(movesFacing({ x: -1, y: -1 }).right).toEqual({ x: -STEP, y: 0 })
  })

  it('adds the step to the point the candidate stands at', () => {
    expect(nudgeCandidateInView({ x: 500, y: -700 }, 'ArrowUp', STEP, WEST)).toEqual({
      x: 400,
      y: -700,
    })
  })

  it('returns null for a key that is not an arrow', () => {
    expect(nudgeCandidateInView(origin, 'Enter', STEP, SOUTH)).toBeNull()
  })
})
