import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountDragPlan, UPPER, WALL_END, WALL_START } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const NORTH_OF_END = { x: WALL_END.x, y: 1000 }

function draggedWallEnd() {
  const plan = mountDragPlan('wall')
  plan.pressDown(WALL_END)
  plan.dragTo(NORTH_OF_END)
  return plan
}

const ON_THE_WALL = { x: 4000, y: 0 }
const ONE_METER_NORTH = { x: 4000, y: 1000 }

function movedWall() {
  const plan = mountDragPlan('wall')
  plan.pressDown(ON_THE_WALL)
  plan.dragTo(ONE_METER_NORTH)
  return plan
}

function wallStart(plan: ReturnType<typeof mountDragPlan>) {
  return plan.project().floors[0]?.walls[0]?.start
}

describe('a drag in progress when its tool is put away or the active floor changes', () => {
  it('is discarded, with no history entry, when another tool becomes the active one', () => {
    const plan = draggedWallEnd()

    plan.changeTool('draw-wall')
    plan.release(NORTH_OF_END)

    expect(plan.wallEnd()).toEqual(WALL_END)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('is discarded, with no history entry, when the active floor changes', () => {
    const plan = draggedWallEnd()

    plan.changeActiveFloor(UPPER)
    plan.release(NORTH_OF_END)

    expect(plan.wallEnd()).toEqual(WALL_END)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves the committed document as it was while the drag is still held', () => {
    const plan = draggedWallEnd()

    expect(plan.session.getCommittedProject().floors[0]?.walls[0]?.end).toEqual(WALL_END)
  })

  it('discards a move of the selected wall when another tool becomes the active one', () => {
    const plan = movedWall()

    plan.changeTool('draw-wall')
    plan.release(ONE_METER_NORTH)

    expect(wallStart(plan)).toEqual(WALL_START)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('discards a move of the selected wall when the active floor changes', () => {
    const plan = movedWall()

    plan.changeActiveFloor(UPPER)
    plan.release(ONE_METER_NORTH)

    expect(wallStart(plan)).toEqual(WALL_START)
    expect(plan.session.canUndo()).toBe(false)
  })
})
