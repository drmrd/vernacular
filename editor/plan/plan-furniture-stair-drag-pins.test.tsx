import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CHAIR_CENTER,
  mountDragPlan,
  STAIR_CENTER,
  type DraggableKind,
} from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const SECONDARY_BUTTON = 2
const SLIDE_MM = 1000
const FAR_OUTSIDE_THE_PLAN = { x: 60000, y: 2000 }

interface Draggable {
  readonly kind: DraggableKind
  readonly center: { x: number; y: number }
  readonly command: string
}

const DRAGGABLES: readonly Draggable[] = [
  { kind: 'furniture', center: CHAIR_CENTER, command: 'floor/move-furniture' },
  { kind: 'stair', center: STAIR_CENTER, command: 'project/move-stair' },
]

function positionOf(plan: ReturnType<typeof mountDragPlan>, kind: DraggableKind) {
  return kind === 'furniture' ? plan.chairPosition() : plan.stairPosition()
}

describe.each(DRAGGABLES)('dragging the selected $kind under the Select tool', (draggable) => {
  const { kind, center, command } = draggable
  const slid = { x: center.x + SLIDE_MM, y: center.y }

  it('moves it to where the pointer is released, with one command', () => {
    const plan = mountDragPlan(kind)

    plan.pressDown(center)
    plan.dragTo(slid)
    plan.release(slid)

    expect(plan.dispatchedTypes()).toEqual([command])
    expect(positionOf(plan, kind)).toEqual(slid)
  })

  it('takes a release outside the plan, where the pointer was captured, as the end', () => {
    const plan = mountDragPlan(kind)

    plan.pressDown(center)
    plan.dragTo(slid)
    plan.release(FAR_OUTSIDE_THE_PLAN)

    expect(plan.dispatchedTypes()).toEqual([command])
    expect(positionOf(plan, kind).x).toBe(FAR_OUTSIDE_THE_PLAN.x)
  })

  it('starts no drag from a press with the secondary button', () => {
    const plan = mountDragPlan(kind)
    const button = { button: SECONDARY_BUTTON }

    plan.pressDown(center, button)
    plan.dragTo(slid, button)
    plan.release(slid, button)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(positionOf(plan, kind)).toEqual(center)
  })
})
