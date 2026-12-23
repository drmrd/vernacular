import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addFloor, type Point } from '../../core'
import { pressEscape } from './plan-keyboard-test-support'
import {
  CHAIR_CENTER,
  DOOR_CENTER,
  DOOR_WIDTH_MM,
  type DraggableKind,
  mountDragPlan,
  readoutText,
  STAIR_CENTER,
  UPPER,
  WALL_END,
  WALL_START,
} from './plan-drag-test-support'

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

describe('the readout and the wall guide of a wall end drag that its scope discards', () => {
  it.each([
    {
      change: 'another tool becomes the active one',
      happen: (plan: ReturnType<typeof mountDragPlan>) => plan.changeTool('draw-wall'),
    },
    {
      change: 'the active floor changes',
      happen: (plan: ReturnType<typeof mountDragPlan>) => plan.changeActiveFloor(UPPER),
    },
  ])('go away when $change, with the pointer still held', ({ happen }) => {
    const plan = draggedWallEnd()
    expect(readoutText()).not.toBeNull()
    expect(plan.wallGuide()).not.toEqual([])

    happen(plan)

    expect({ readout: readoutText(), guide: plan.wallGuide() }).toEqual({
      readout: null,
      guide: [],
    })
  })
})

/** Unmounts the plan with the pointer still held, as a switch of the view mode away from it does. */
function unmountThePlan() {
  cleanup()
}

/** One write that has nothing to do with the drag, then its undo. */
function writeAndUndoAnUnrelatedEdit(plan: ReturnType<typeof mountDragPlan>) {
  plan.session.dispatch(addFloor('Attic'))
  plan.session.undo()
}

describe('a drag in progress when the plan unmounts', () => {
  it('discards a wall end drag, so the next unrelated edit commits none of it', () => {
    const plan = draggedWallEnd()

    unmountThePlan()

    expect(plan.wallEnd()).toEqual(WALL_END)
    writeAndUndoAnUnrelatedEdit(plan)
    expect(plan.wallEnd()).toEqual(WALL_END)
    expect(plan.session.canUndo()).toBe(false)
  })

  it('discards a move of the selected wall, so the next unrelated edit commits none of it', () => {
    const plan = movedWall()

    unmountThePlan()

    expect(wallStart(plan)).toEqual(WALL_START)
    writeAndUndoAnUnrelatedEdit(plan)
    expect(wallStart(plan)).toEqual(WALL_START)
    expect(plan.session.canUndo()).toBe(false)
  })
})

const ONE_METER = 1000
const HALF = 2
const RIGHT_JAMB = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / HALF, y: 0 }

function eastOf(point: Point, mm: number): Point {
  return { x: point.x + mm, y: point.y }
}

/** A drag of each kind on the plan: what is selected, where the press lands, and where it goes. */
const DRAGS: readonly { drag: string; kind: DraggableKind; press: Point; to: Point }[] = [
  { drag: 'a wall end', kind: 'wall', press: WALL_END, to: NORTH_OF_END },
  { drag: 'a move of the selected wall', kind: 'wall', press: ON_THE_WALL, to: ONE_METER_NORTH },
  { drag: 'a door', kind: 'opening', press: DOOR_CENTER, to: eastOf(DOOR_CENTER, ONE_METER) },
  { drag: 'a jamb of a door', kind: 'opening', press: RIGHT_JAMB, to: eastOf(RIGHT_JAMB, 150) },
  { drag: 'a chair', kind: 'furniture', press: CHAIR_CENTER, to: eastOf(CHAIR_CENTER, ONE_METER) },
  { drag: 'a stair', kind: 'stair', press: STAIR_CENTER, to: eastOf(STAIR_CENTER, ONE_METER) },
]

describe('Escape during a drag', () => {
  it.each(DRAGS)('ends $drag and keeps the element selected', async ({ kind, press, to }) => {
    const plan = mountDragPlan(kind)
    const selected = plan.selection.getSelectedElements()
    plan.pressDown(press)
    plan.dragTo(to)

    await pressEscape()
    plan.release(to)

    expect(plan.selection.getSelectedElements()).toEqual(selected)
    expect(selected).toHaveLength(1)
    expect(plan.session.canUndo()).toBe(false)
  })
})
