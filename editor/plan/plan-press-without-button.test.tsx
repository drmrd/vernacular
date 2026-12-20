import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from '../elements/roof/roof-tool-plan-test-support'
import { mountDragPlan, WALL_END, WALL_START } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const HELD = { pointerType: 'mouse', pointerId: 1, held: true }
const NO_BUTTON = { ...HELD, held: false }
const NORTH_OF_END = { x: WALL_END.x, y: 1000 }
const NORTH_OF_START = { x: WALL_START.x, y: 1000 }
const FURTHER_NORTH = { x: WALL_END.x, y: 2000 }

describe('a press whose release never arrived', () => {
  it('ends at the next move with no button down, and commits nothing for the late release', () => {
    const plan = mountDragPlan('wall')
    canvasOfPlan().setPointerCapture = vi.fn()
    plan.fire('pointerdown', WALL_END, HELD)
    plan.fire('pointermove', NORTH_OF_END, HELD)

    plan.fire('pointermove', FURTHER_NORTH, NO_BUTTON)
    plan.fire('pointerup', FURTHER_NORTH, NO_BUTTON)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.wallEnd()).toEqual(WALL_END)
  })

  it('lets the next press grab and drag the other end of the wall', () => {
    const plan = mountDragPlan('wall')
    canvasOfPlan().setPointerCapture = vi.fn()
    plan.fire('pointerdown', WALL_END, HELD)
    plan.fire('pointermove', NORTH_OF_END, HELD)
    plan.fire('pointermove', FURTHER_NORTH, NO_BUTTON)

    plan.fire('pointerdown', WALL_START, HELD)
    plan.fire('pointermove', NORTH_OF_START, HELD)
    plan.fire('pointerup', NORTH_OF_START, NO_BUTTON)

    expect(plan.dispatchedTypes()).toEqual(['floor/move-wall-endpoint'])
    expect(plan.project().floors[0]!.walls[0]!.start).toEqual(NORTH_OF_START)
    expect(plan.wallEnd()).toEqual(WALL_END)
  })
})
