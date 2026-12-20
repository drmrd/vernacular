import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from '../elements/roof/roof-tool-plan-test-support'
import {
  CHAIR_CENTER,
  loseCapture,
  mountDragPlan,
  STAIR_CENTER,
  type DraggableKind,
} from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const SLIDE_MM = 1000
// At the fixed zoom of 0.08 pixels to the millimeter, 25 mm is 2 px and 100 mm is 8 px.
const TWO_PX_MM = 25
const EIGHT_PX_MM = 100
const FINGER = { pointerType: 'touch', pointerId: 1, held: true }
const OTHER_FINGER = { pointerType: 'touch', pointerId: 2, held: true }
const INTERRUPTIONS: ReadonlyArray<readonly [string, () => void]> = [
  [
    'a pointer cancel',
    () => fireEvent(canvasOfPlan(), new MouseEvent('pointercancel', { bubbles: true })),
  ],
  ['a lost pointer capture', loseCapture],
]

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

describe.each(DRAGGABLES)('a drag of the selected $kind', ({ kind, center, command }) => {
  const slid = { x: center.x + SLIDE_MM, y: center.y }

  it.each(INTERRUPTIONS)(
    'ends on %s with no command and the element in place',
    (_name, interrupt) => {
      const plan = mountDragPlan(kind)
      plan.pressDown(center)
      plan.dragTo(slid)

      interrupt()
      plan.release(slid)

      expect(plan.dispatchedTypes()).toEqual([])
      expect(positionOf(plan, kind)).toEqual(center)
    },
  )

  it('moves nothing for a mouse release 2 px from the press', () => {
    const plan = mountDragPlan(kind)
    const release = { x: center.x + TWO_PX_MM, y: center.y }

    plan.pressDown(center)
    plan.dragTo(release)
    plan.release(release)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(positionOf(plan, kind)).toEqual(center)
  })

  it('moves nothing for a touch release 8 px from the press', () => {
    const plan = mountDragPlan(kind)
    const release = { x: center.x + EIGHT_PX_MM, y: center.y }

    plan.fire('pointerdown', center, FINGER)
    plan.fire('pointermove', release, FINGER)
    plan.fire('pointerup', release, { ...FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual([])
    expect(positionOf(plan, kind)).toEqual(center)
  })

  it('ignores a second finger, and the first finger finishes the drag', () => {
    const plan = mountDragPlan(kind)
    const elsewhere = { x: 5000, y: 4000 }
    plan.fire('pointerdown', center, FINGER)
    plan.fire('pointermove', slid, FINGER)

    plan.fire('pointerdown', elsewhere, OTHER_FINGER)
    plan.fire('pointermove', { x: 5500, y: 4000 }, OTHER_FINGER)
    plan.fire('pointerup', { x: 5500, y: 4000 }, { ...OTHER_FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual([])

    plan.fire('pointerup', slid, { ...FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual([command])
    expect(positionOf(plan, kind)).toEqual(slid)
  })
})
