import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pressEscape } from '../elements/roof/roof-tool-plan-test-support'
import { cancelPointer, mountDragPlan } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const ON_THE_WALL = { x: 4000, y: 0 }
const ONE_METER_NORTH = { x: 4000, y: 1000 }

function wallStartY(plan: ReturnType<typeof mountDragPlan>): number | undefined {
  return plan.project().floors[0]?.walls[0]?.start.y
}

function draggedWall() {
  const plan = mountDragPlan('wall')
  plan.pressDown(ON_THE_WALL)
  plan.dragTo(ONE_METER_NORTH)
  return plan
}

describe('a move of the selected wall by its body, before release', () => {
  it('holds the moved wall in the session while the committed document keeps it in place', () => {
    const plan = draggedWall()

    expect(wallStartY(plan)).toBe(ONE_METER_NORTH.y)
    expect(plan.session.getCommittedProject().floors[0]?.walls[0]?.start.y).toBe(0)
  })

  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const plan = draggedWall()

    await pressEscape()
    plan.release(ONE_METER_NORTH)

    expect(wallStartY(plan)).toBe(0)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the browser cancels the pointer', () => {
    const plan = draggedWall()

    cancelPointer()

    expect(wallStartY(plan)).toBe(0)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves exactly one history entry on release, which one undo takes back', () => {
    const plan = draggedWall()

    plan.release(ONE_METER_NORTH)
    plan.session.undo()

    expect(wallStartY(plan)).toBe(0)
    expect(plan.session.canUndo()).toBe(false)
  })
})
