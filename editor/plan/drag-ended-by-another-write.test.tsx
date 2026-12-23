import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFloor, type Point } from '../../core'
import { press } from './plan-keyboard-test-support'
import {
  DOOR_CENTER,
  DOOR_WIDTH_MM,
  mountDragPlan,
  readoutText,
  WALL_END,
} from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

type Plan = ReturnType<typeof mountDragPlan>

const NORTH_OF_END = { x: WALL_END.x, y: 1000 }
const FURTHER_NORTH = { x: WALL_END.x, y: 2000 }
const FURTHEST_NORTH = { x: WALL_END.x, y: 3000 }
const NUDGE_RIGHT_MM = 100

/** A write that the drag did not send, and where it leaves the end of the dragged wall. */
const OTHER_WRITES: readonly {
  write: string
  happen: (plan: Plan) => void | Promise<void>
  leftAt: Point
}[] = [
  {
    write: 'an undo',
    happen: (plan) => act(() => void plan.session.undo()),
    leftAt: WALL_END,
  },
  {
    write: 'a command from elsewhere',
    happen: (plan) => act(() => void plan.session.dispatch(addFloor('Attic'))),
    leftAt: NORTH_OF_END,
  },
  {
    write: 'an arrow key',
    happen: () => press('ArrowRight'),
    leftAt: { x: NORTH_OF_END.x + NUDGE_RIGHT_MM, y: NORTH_OF_END.y },
  },
]

function draggedWallEnd() {
  const plan = mountDragPlan('wall')
  plan.pressDown(WALL_END)
  plan.dragTo(NORTH_OF_END)
  expect(readoutText()).not.toBeNull()
  expect(plan.wallGuide()).not.toEqual([])
  return plan
}

describe('a drag of a wall end that another write has ended, with the pointer still held', () => {
  it.each(OTHER_WRITES)(
    'shows no readout and no wall guide at later moves after $write',
    async ({ happen, leftAt }) => {
      const plan = draggedWallEnd()

      await happen(plan)
      plan.dragTo(FURTHER_NORTH)
      plan.dragTo(FURTHEST_NORTH)

      expect({ readout: readoutText(), guide: plan.wallGuide(), end: plan.wallEnd() }).toEqual({
        readout: null,
        guide: [],
        end: leftAt,
      })
    },
  )

  it.each(OTHER_WRITES)(
    'shows both again at the next press and drag after $write',
    async ({ happen, leftAt }) => {
      const plan = draggedWallEnd()

      await happen(plan)
      plan.dragTo(FURTHER_NORTH)
      plan.release(FURTHER_NORTH)
      plan.pressDown(leftAt)
      plan.dragTo(FURTHEST_NORTH)

      expect(readoutText()).not.toBeNull()
      expect(plan.wallGuide()).not.toEqual([])
      expect(plan.wallEnd()).toEqual(FURTHEST_NORTH)
    },
  )
})

const HALF = 2
const RIGHT_JAMB = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / HALF, y: 0 }

function eastOfTheJamb(mm: number): Point {
  return { x: RIGHT_JAMB.x + mm, y: RIGHT_JAMB.y }
}

describe('a drag of a jamb of a door that an undo has ended, with the pointer still held', () => {
  it('shows no width readout at later moves', () => {
    const plan = mountDragPlan('opening')
    plan.pressDown(RIGHT_JAMB)
    plan.dragTo(eastOfTheJamb(150))
    expect(readoutText()).not.toBeNull()

    act(() => void plan.session.undo())
    plan.dragTo(eastOfTheJamb(300))
    plan.dragTo(eastOfTheJamb(450))

    expect(readoutText()).toBeNull()
    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
  })
})
