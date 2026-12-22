import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFloor, type Point } from '../../core'
import { pressEscape } from '../elements/roof/roof-tool-plan-test-support'
import { cancelPointer, CHAIR_CENTER, mountDragPlan, UPPER } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const MOVE_COMMAND = 'floor/move-furniture'
const ONE_METER_EAST = { x: CHAIR_CENTER.x + 1000, y: CHAIR_CENTER.y }
const TWO_METERS_EAST = { x: CHAIR_CENTER.x + 2000, y: CHAIR_CENTER.y }
const CORNER_COUNT = 4

function draggedChair() {
  const plan = mountDragPlan('furniture')
  plan.pressDown(CHAIR_CENTER)
  plan.dragTo(ONE_METER_EAST)
  return plan
}

/** The middle of the footprint that the scene graph gives the chair. */
function sceneChairCenter(plan: ReturnType<typeof mountDragPlan>): Point {
  const corners = plan.session.getSceneGraph().furniture[0]!.footprintCorners
  return {
    x: corners.reduce((sum, corner) => sum + corner.x, 0) / CORNER_COUNT,
    y: corners.reduce((sum, corner) => sum + corner.y, 0) / CORNER_COUNT,
  }
}

describe('a drag of the selected chair, before release', () => {
  it('gives the session and the scene graph the moved chair, while the committed document keeps it', () => {
    const plan = draggedChair()

    expect(plan.chairPosition()).toEqual(ONE_METER_EAST)
    expect(sceneChairCenter(plan)).toEqual(ONE_METER_EAST)
    expect(plan.session.getCommittedProject().floors[0]?.furniture[0]?.position).toEqual(
      CHAIR_CENTER,
    )
  })

  it('moves the chair by the whole drag from the press at each step, not step on step', () => {
    const plan = draggedChair()

    plan.dragTo(TWO_METERS_EAST)

    expect(plan.chairPosition()).toEqual(TWO_METERS_EAST)
  })
})

describe('the end of a drag of the selected chair', () => {
  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const plan = draggedChair()

    await pressEscape()
    plan.release(ONE_METER_EAST)

    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when the browser cancels the pointer', () => {
    const plan = draggedChair()

    cancelPointer()

    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves exactly one history entry on release, which one undo takes back', () => {
    const plan = draggedChair()
    plan.dragTo(TWO_METERS_EAST)

    plan.release(TWO_METERS_EAST)
    expect(plan.dispatchedTypes()).toEqual([MOVE_COMMAND])
    plan.session.undo()

    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the drag comes back to the press before release', () => {
    const plan = draggedChair()

    plan.dragTo(CHAIR_CENTER)
    plan.release(CHAIR_CENTER)

    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when another tool becomes the active one', () => {
    const plan = draggedChair()

    plan.changeTool('draw-wall')
    plan.release(ONE_METER_EAST)

    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the active floor changes', () => {
    const plan = draggedChair()

    plan.changeActiveFloor(UPPER)
    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    plan.release(ONE_METER_EAST)

    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the plan unmounts, so a later edit commits none of the drag', () => {
    const plan = draggedChair()

    cleanup()

    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    plan.session.dispatch(addFloor('Attic'))
    plan.session.undo()
    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
    expect(plan.session.canUndo()).toBe(false)
  })
})
