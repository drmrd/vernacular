import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pressEscape } from '../elements/roof/roof-tool-plan-test-support'
import { cancelPointer, mountDragPlan, WALL_END } from './plan-drag-test-support'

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

describe('a drag of the end of the selected wall, before release', () => {
  it('holds the moved end in the session while the committed document, which a save reads, keeps it', () => {
    const plan = draggedWallEnd()

    expect(plan.wallEnd()).toEqual(NORTH_OF_END)
    expect(plan.session.getCommittedProject().floors[0]?.walls[0]?.end).toEqual(WALL_END)
  })

  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const plan = draggedWallEnd()

    await pressEscape()
    plan.release(NORTH_OF_END)

    expect(plan.wallEnd()).toEqual(WALL_END)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the browser cancels the pointer', () => {
    const plan = draggedWallEnd()

    cancelPointer()

    expect(plan.wallEnd()).toEqual(WALL_END)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves exactly one history entry on release, which one undo takes back', () => {
    const plan = draggedWallEnd()

    plan.release(NORTH_OF_END)
    expect(plan.wallEnd()).toEqual(NORTH_OF_END)
    plan.session.undo()

    expect(plan.wallEnd()).toEqual(WALL_END)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the end is dragged out and back to where it stood', () => {
    const plan = draggedWallEnd()

    plan.dragTo(WALL_END)
    plan.release(WALL_END)

    expect(plan.wallEnd()).toEqual(WALL_END)
    expect(plan.session.canUndo()).toBe(false)
  })
})
