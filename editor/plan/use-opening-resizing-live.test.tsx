import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFloor, createOpening, placeOpening } from '../../core'
import { pressEscape } from './plan-keyboard-test-support'
import {
  cancelPointer,
  DOOR_CENTER,
  DOOR_WIDTH_MM,
  GROUND,
  mountDragPlan,
  readoutText,
  UPPER,
} from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const RESIZE_COMMAND = 'floor/resize-opening-edge'
const HALF = 2
const RIGHT_JAMB = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / HALF, y: 0 }
const WIDER_BY_150 = { x: RIGHT_JAMB.x + 150, y: 0 }
const WIDER_BY_300 = { x: RIGHT_JAMB.x + 300, y: 0 }
const NEIGHBOR = { center: 3300, left: 2850 }
const FAR_PAST_THE_NEIGHBOR = { x: 3500, y: 0 }

function draggedJamb() {
  const plan = mountDragPlan('opening')
  plan.pressDown(RIGHT_JAMB)
  plan.dragTo(WIDER_BY_150)
  return plan
}

function sceneDoorWidth(plan: ReturnType<typeof mountDragPlan>): number | undefined {
  return plan.session.getSceneGraph().openings[0]?.width
}

function rightJambOf(door: { position: number; width: number }): number {
  return door.position + door.width / HALF
}

describe('a drag of a jamb of the selected door, before release', () => {
  it('gives the session and the scene graph the widened door, while the committed document keeps it', () => {
    const plan = draggedJamb()

    expect(plan.door().width).toBe(DOOR_WIDTH_MM + 150)
    expect(sceneDoorWidth(plan)).toBe(DOOR_WIDTH_MM + 150)
    expect(plan.session.getCommittedProject().floors[0]?.openings[0]?.width).toBe(DOOR_WIDTH_MM)
  })

  it('shows the width that the session holds in the readout at the pointer', () => {
    const plan = draggedJamb()

    expect(readoutText()).toBe('1.05 m')
    expect(plan.door().width).toBe(DOOR_WIDTH_MM + 150)
  })

  it('keeps the far jamb where it stood as each step replaces the one before', () => {
    const plan = draggedJamb()

    plan.dragTo(WIDER_BY_300)

    expect(plan.door().width).toBe(DOOR_WIDTH_MM + 300)
    expect(plan.door().position - plan.door().width / HALF).toBe(
      DOOR_CENTER.x - DOOR_WIDTH_MM / HALF,
    )
  })

  it('stops the jamb at the next door on the wall while the pointer goes on past it', () => {
    const plan = mountDragPlan('opening')
    const neighbor = createOpening({
      id: 'door-b',
      type: 'door-single',
      hostWallId: plan.door().hostWallId,
      position: NEIGHBOR.center,
      width: DOOR_WIDTH_MM,
    })
    plan.session.dispatch(placeOpening(GROUND, neighbor))

    plan.pressDown(RIGHT_JAMB)
    plan.dragTo(FAR_PAST_THE_NEIGHBOR)

    expect(rightJambOf(plan.door())).toBe(NEIGHBOR.left)
  })
})

describe('the end of a drag of a jamb of the selected door', () => {
  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const plan = draggedJamb()

    await pressEscape()
    plan.release(WIDER_BY_150)

    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when the browser cancels the pointer', () => {
    const plan = draggedJamb()

    cancelPointer()

    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves exactly one history entry on release, which one undo takes back', () => {
    const plan = draggedJamb()
    plan.dragTo(WIDER_BY_300)

    plan.release(WIDER_BY_300)
    expect(plan.dispatchedTypes()).toEqual([RESIZE_COMMAND])
    plan.session.undo()

    expect(plan.door()).toMatchObject({ width: DOOR_WIDTH_MM, position: DOOR_CENTER.x })
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the drag comes back to the press before release', () => {
    const plan = draggedJamb()

    plan.dragTo(RIGHT_JAMB)
    plan.release(RIGHT_JAMB)

    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when another tool becomes the active one', () => {
    const plan = draggedJamb()

    plan.changeTool('draw-wall')
    plan.release(WIDER_BY_150)

    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the active floor changes', () => {
    const plan = draggedJamb()

    plan.changeActiveFloor(UPPER)
    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    plan.release(WIDER_BY_150)

    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the plan unmounts, so a later edit commits none of the drag', () => {
    const plan = draggedJamb()

    cleanup()

    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    plan.session.dispatch(addFloor('Attic'))
    plan.session.undo()
    expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    expect(plan.session.canUndo()).toBe(false)
  })
})
