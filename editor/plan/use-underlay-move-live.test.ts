import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFloor } from '../../core'
import { pressEscape } from './plan-keyboard-test-support'
import {
  MOUSE,
  mountUnderlayPlan,
  ORIGIN,
  UNDERLAY_LEFT_PX,
  UPPER,
} from './plan-underlay-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const MOVE_COMMAND = 'floor/move-underlay'
const RELEASED = { ...MOUSE, held: false }
const DRAG = { x: 60, y: 40 }
const FURTHER = { x: 150, y: 90 }
// The plan's y axis points up the screen, so a pointer that goes down moves the underlay to a lower y.
const WORLD_OF = ({ x, y }: { x: number; y: number }) => ({ x, y: -y })

async function draggedUnderlay() {
  const plan = await mountUnderlayPlan()
  const start = plan.offset()!
  plan.fire('pointerdown', ORIGIN)
  plan.fire('pointermove', DRAG)
  return { plan, start }
}

function movedBy(start: { x: number; y: number }, delta: { x: number; y: number }) {
  return { x: start.x + delta.x, y: start.y + delta.y }
}

describe('a drag of the selected underlay, before release', () => {
  it('gives the session, the scene graph, and the painted plan the moved underlay, while the committed document keeps it', async () => {
    const { plan, start } = await draggedUnderlay()

    expect(plan.offset()).toEqual(movedBy(start, WORLD_OF(DRAG)))
    expect(plan.session.getSceneGraph().underlays[0]?.placement.offset).toEqual(
      movedBy(start, WORLD_OF(DRAG)),
    )
    expect(plan.paintedDx()).toBe(UNDERLAY_LEFT_PX + DRAG.x)
    expect(plan.session.getCommittedProject().floors[0]?.underlays[0]?.placement.offset).toEqual(
      start,
    )
  })

  it('moves the underlay by the whole drag from the press at each step, not step on step', async () => {
    const { plan, start } = await draggedUnderlay()

    plan.fire('pointermove', FURTHER)

    expect(plan.offset()).toEqual(movedBy(start, WORLD_OF(FURTHER)))
  })
})

describe('the end of a drag of the selected underlay', () => {
  it('leaves no history entry when Escape ends it, even if the pointer is then released', async () => {
    const { plan, start } = await draggedUnderlay()

    await pressEscape()
    plan.fire('pointerup', DRAG, RELEASED)

    expect(plan.offset()).toEqual(start)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.paintedDx()).toBe(UNDERLAY_LEFT_PX)
  })

  it('keeps the underlay selected when Escape ends it, so the next press drags it again', async () => {
    const { plan, start } = await draggedUnderlay()
    await pressEscape()
    plan.fire('pointerup', DRAG, RELEASED)

    plan.fire('pointerdown', ORIGIN)
    plan.fire('pointermove', DRAG)
    plan.fire('pointerup', DRAG, RELEASED)

    expect(plan.offset()).toEqual(movedBy(start, WORLD_OF(DRAG)))
  })

  it('leaves no history entry when the browser cancels the pointer', async () => {
    const { plan, start } = await draggedUnderlay()

    plan.interrupt('pointercancel')

    expect(plan.offset()).toEqual(start)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves exactly one history entry on release, which one undo takes back', async () => {
    const { plan, start } = await draggedUnderlay()
    plan.fire('pointermove', FURTHER)

    plan.fire('pointerup', FURTHER, RELEASED)
    expect(plan.dispatchedTypes()).toEqual([MOVE_COMMAND])
    plan.session.undo()

    expect(plan.offset()).toEqual(start)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the drag comes back to the press before release', async () => {
    const { plan, start } = await draggedUnderlay()

    plan.fire('pointermove', ORIGIN)
    plan.fire('pointerup', ORIGIN, RELEASED)

    expect(plan.offset()).toEqual(start)
    expect(plan.session.canUndo()).toBe(false)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('leaves no history entry when another tool becomes the active one', async () => {
    const { plan, start } = await draggedUnderlay()

    plan.changeTool('draw-wall')
    plan.fire('pointerup', DRAG, RELEASED)

    expect(plan.offset()).toEqual(start)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the active floor changes', async () => {
    const { plan, start } = await draggedUnderlay()

    plan.changeActiveFloor(UPPER)
    expect(plan.offset()).toEqual(start)
    plan.fire('pointerup', DRAG, RELEASED)

    expect(plan.offset()).toEqual(start)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('leaves no history entry when the plan unmounts, so a later edit commits none of the drag', async () => {
    const { plan, start } = await draggedUnderlay()

    cleanup()

    expect(plan.offset()).toEqual(start)
    plan.session.dispatch(addFloor('Attic'))
    plan.session.undo()
    expect(plan.offset()).toEqual(start)
    expect(plan.session.canUndo()).toBe(false)
  })
})
