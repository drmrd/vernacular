import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createOpening, moveOpening, placeOpening } from '../../core'
import { pressEscape } from './plan-keyboard-test-support'
import { cancelPointer, DOOR_CENTER, GROUND, mountDragPlan, UPPER } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const MOVE_COMMAND = 'floor/move-opening'
const HALF_A_METER = 500
const ONE_METER = 1000
const SLID_ONE_METER = { x: DOOR_CENTER.x + ONE_METER, y: 0 }
const SLID_ONE_AND_A_HALF_METERS = { x: SLID_ONE_METER.x + HALF_A_METER, y: 0 }
const NEIGHBOR_CENTER = 4000
const FAR_PAST_THE_NEIGHBOR = { x: 5000, y: 0 }

function draggedDoor() {
  const plan = mountDragPlan('opening')
  plan.pressDown(DOOR_CENTER)
  plan.dragTo(SLID_ONE_METER)
  return plan
}

function sceneDoorX(plan: ReturnType<typeof mountDragPlan>): number | undefined {
  return plan.session.getSceneGraph().openings[0]?.center.x
}

describe('a drag of the selected door along its wall, before release', () => {
  it('gives the session and the scene graph the slid door, while the committed document keeps it', () => {
    const plan = draggedDoor()

    expect(plan.door().position).toBe(SLID_ONE_METER.x)
    expect(sceneDoorX(plan)).toBeCloseTo(SLID_ONE_METER.x)
    expect(plan.session.getCommittedProject().floors[0]?.openings[0]?.position).toBe(DOOR_CENTER.x)
  })

  it('follows the pointer from step to step, each step replacing the one before', () => {
    const plan = draggedDoor()

    plan.dragTo(SLID_ONE_AND_A_HALF_METERS)

    expect(plan.door().position).toBe(SLID_ONE_AND_A_HALF_METERS.x)
  })

  it('stops flush against the next door on the wall while the pointer goes on past it', () => {
    const plan = mountDragPlan('opening')
    const neighbor = createOpening({
      id: 'door-b',
      type: 'door-single',
      hostWallId: plan.door().hostWallId,
      position: NEIGHBOR_CENTER,
      width: plan.door().width,
    })
    plan.session.dispatch(placeOpening(GROUND, neighbor))
    const flushPosition = NEIGHBOR_CENTER - plan.door().width

    plan.pressDown(DOOR_CENTER)
    plan.dragTo(FAR_PAST_THE_NEIGHBOR)

    expect(plan.door().position).toBe(flushPosition)
    plan.release(FAR_PAST_THE_NEIGHBOR)
    expect(plan.door().position).toBe(flushPosition)
  })
})

describe('the end of a drag of the selected door', () => {
  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const plan = draggedDoor()

    await pressEscape()
    plan.release(SLID_ONE_METER)

    expect(plan.door().position).toBe(DOOR_CENTER.x)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when the browser cancels the pointer', () => {
    const plan = draggedDoor()

    cancelPointer()

    expect(plan.door().position).toBe(DOOR_CENTER.x)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves exactly one history entry on release, which one undo takes back', () => {
    const plan = draggedDoor()
    plan.dragTo(SLID_ONE_AND_A_HALF_METERS)

    plan.release(SLID_ONE_AND_A_HALF_METERS)
    expect(plan.dispatchedTypes()).toEqual([MOVE_COMMAND])
    plan.session.undo()

    expect(plan.door().position).toBe(DOOR_CENTER.x)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the drag comes back to the press before release', () => {
    const plan = draggedDoor()

    plan.dragTo(DOOR_CENTER)
    plan.release(DOOR_CENTER)

    expect(plan.door().position).toBe(DOOR_CENTER.x)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when another tool becomes the active one', () => {
    const plan = draggedDoor()

    plan.changeTool('draw-wall')
    plan.release(SLID_ONE_METER)

    expect(plan.door().position).toBe(DOOR_CENTER.x)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the active floor changes', () => {
    const plan = draggedDoor()

    plan.changeActiveFloor(UPPER)
    expect(plan.door().position).toBe(DOOR_CENTER.x)
    plan.release(SLID_ONE_METER)

    expect(plan.door().position).toBe(DOOR_CENTER.x)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the plan unmounts, so a later edit commits none of the drag', () => {
    const plan = draggedDoor()

    cleanup()

    expect(plan.door().position).toBe(DOOR_CENTER.x)
    plan.session.dispatch(moveOpening(GROUND, plan.door().id, DOOR_CENTER.x))
    plan.session.undo()
    expect(plan.door().position).toBe(DOOR_CENTER.x)
    expect(plan.session.canUndo()).toBe(false)
  })
})
