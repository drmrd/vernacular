import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFloor } from '../../core'
import { pressEscape } from '../elements/roof/roof-tool-plan-test-support'
import { cancelPointer, mountDragPlan, STAIR_CENTER, UPPER } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const MOVE_COMMAND = 'project/move-stair'
const ONE_METER_EAST = { x: STAIR_CENTER.x + 1000, y: STAIR_CENTER.y }
const TWO_METERS_EAST = { x: STAIR_CENTER.x + 2000, y: STAIR_CENTER.y }

function draggedStair() {
  const plan = mountDragPlan('stair')
  plan.pressDown(STAIR_CENTER)
  plan.dragTo(ONE_METER_EAST)
  return plan
}

describe('a drag of the selected stair, before release', () => {
  it('gives the session and the scene graph the moved stair, while the committed document keeps it', () => {
    const plan = draggedStair()

    expect(plan.stairPosition()).toEqual(ONE_METER_EAST)
    expect(plan.session.getSceneGraph().stairs[0]?.position).toEqual(ONE_METER_EAST)
    expect(plan.session.getCommittedProject().stairs[0]?.position).toEqual(STAIR_CENTER)
  })

  it('moves the stair by the whole drag from the press at each step, not step on step', () => {
    const plan = draggedStair()

    plan.dragTo(TWO_METERS_EAST)

    expect(plan.stairPosition()).toEqual(TWO_METERS_EAST)
  })
})

describe('the end of a drag of the selected stair', () => {
  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const plan = draggedStair()

    await pressEscape()
    plan.release(ONE_METER_EAST)

    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when the browser cancels the pointer', () => {
    const plan = draggedStair()

    cancelPointer()

    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves exactly one history entry on release, which one undo takes back', () => {
    const plan = draggedStair()
    plan.dragTo(TWO_METERS_EAST)

    plan.release(TWO_METERS_EAST)
    expect(plan.dispatchedTypes()).toEqual([MOVE_COMMAND])
    plan.session.undo()

    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when another tool becomes the active one', () => {
    const plan = draggedStair()

    plan.changeTool('draw-wall')
    plan.release(ONE_METER_EAST)

    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the active floor changes', () => {
    const plan = draggedStair()

    plan.changeActiveFloor(UPPER)
    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    plan.release(ONE_METER_EAST)

    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the plan unmounts, so a later edit commits none of the drag', () => {
    const plan = draggedStair()

    cleanup()

    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    plan.session.dispatch(addFloor('Attic'))
    plan.session.undo()
    expect(plan.stairPosition()).toEqual(STAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })
})
