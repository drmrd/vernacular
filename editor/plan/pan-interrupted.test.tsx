import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from './plan-pointer-test-support'
import {
  cancelPointer,
  CHAIR_CENTER,
  type ClientPosition,
  fireAtClient,
  loseCapture,
  mountDragPlan,
  MOUSE_POINTER_ID,
  WALL_END,
  type Who,
} from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

type Plan = ReturnType<typeof mountDragPlan>

const START: ClientPosition = { clientX: 200, clientY: 200 }
const DRAGGED: ClientPosition = { clientX: 260, clientY: 230 }
const FURTHER: ClientPosition = { clientX: 290, clientY: 270 }
const STRAY: ClientPosition = { clientX: 450, clientY: 120 }

const SECOND_POINTER_ID = 2
const SECOND: Who = { pointerType: 'touch', pointerId: SECOND_POINTER_ID, held: true }
const SELECTED_WALL = 'wall:wall-a'

interface Pan {
  readonly gesture: string
  readonly button: number
  readonly arm: (plan: Plan) => void
}

const MIDDLE: Pan = { gesture: 'a middle-button pan', button: 1, arm: () => {} }
const SPACE: Pan = { gesture: 'a space-bar pan', button: 0, arm: (plan) => plan.holdSpace() }
const PANS = [MIDDLE, SPACE]

function mouse(pan: Pan, held: boolean): Who {
  return { pointerType: 'mouse', pointerId: MOUSE_POINTER_ID, button: pan.button, held }
}

/** Where the origin of the plan is on the screen: the place of the view. */
function viewOf(plan: Plan): ClientPosition {
  return plan.clientOf({ x: 0, y: 0 })
}

/** The place of a view that a pan took from `from` to `to`. */
function panned(view: ClientPosition, from: ClientPosition, to: ClientPosition): ClientPosition {
  return {
    clientX: view.clientX + to.clientX - from.clientX,
    clientY: view.clientY + to.clientY - from.clientY,
  }
}

/** The plan with a pan under way from `START` to `DRAGGED`. */
function mountPanning(pan: Pan) {
  const plan = mountDragPlan('wall')
  const before = viewOf(plan)
  pan.arm(plan)
  fireAtClient('pointerdown', START, mouse(pan, true))
  fireAtClient('pointermove', DRAGGED, mouse(pan, true))
  return { plan, dragged: panned(before, START, DRAGGED) }
}

const cursor = () => canvasOfPlan().style.cursor

const INTERRUPTIONS = [
  { interruption: 'its pointer is canceled', interrupt: () => cancelPointer() },
  { interruption: 'it loses its capture', interrupt: () => loseCapture() },
  { interruption: 'it moves with no button held', interrupt: () => {} },
]

describe.each(PANS)('$gesture whose release does not arrive', (pan) => {
  it.each(INTERRUPTIONS)('ends where it is when $interruption', ({ interrupt }) => {
    const { plan, dragged } = mountPanning(pan)

    interrupt()
    fireAtClient('pointermove', STRAY, mouse(pan, false))
    fireAtClient('pointermove', FURTHER, mouse(pan, false))

    expect(viewOf(plan)).toEqual(dragged)
    expect(cursor()).toBe('grab')
  })
})

describe.each(PANS)('$gesture that is released', (pan) => {
  it('moves the view by the drag, and ignores the lost capture that follows', () => {
    const { plan, dragged } = mountPanning(pan)

    fireAtClient('pointerup', DRAGGED, mouse(pan, false))
    loseCapture()
    fireAtClient('pointermove', STRAY, mouse(pan, false))

    expect(viewOf(plan)).toEqual(dragged)
    expect(cursor()).toBe('grab')
  })
})

const SECOND_POINTER_ENDINGS = [
  {
    ending: 'released',
    end: () => fireAtClient('pointerup', STRAY, { ...SECOND, held: false }),
  },
  { ending: 'canceled', end: () => cancelPointer(SECOND_POINTER_ID) },
  { ending: 'taken from its capture', end: () => loseCapture(SECOND_POINTER_ID) },
]

describe('a second pointer during a pan', () => {
  it('does not move the view, which goes on following the pointer of the pan', () => {
    const { plan, dragged } = mountPanning(MIDDLE)

    fireAtClient('pointerdown', STRAY, SECOND)
    fireAtClient('pointermove', FURTHER, SECOND)
    expect(viewOf(plan)).toEqual(dragged)

    fireAtClient('pointermove', FURTHER, mouse(MIDDLE, true))
    expect(viewOf(plan)).toEqual(panned(dragged, DRAGGED, FURTHER))
  })

  it.each(SECOND_POINTER_ENDINGS)('does not end the pan when it is $ending', ({ end }) => {
    const { plan, dragged } = mountPanning(MIDDLE)

    fireAtClient('pointerdown', STRAY, SECOND)
    end()
    fireAtClient('pointermove', FURTHER, mouse(MIDDLE, true))

    expect(viewOf(plan)).toEqual(panned(dragged, DRAGGED, FURTHER))
    expect(cursor()).toBe('grabbing')
  })

  it('selects nothing with a tap on an element', () => {
    const { plan } = mountPanning(MIDDLE)

    plan.fire('pointerdown', CHAIR_CENTER, SECOND)
    plan.fire('pointerup', CHAIR_CENTER, { ...SECOND, held: false })

    expect(plan.selection.getSelectedIds()).toEqual(new Set([SELECTED_WALL]))
  })

  it('draws nothing with two taps under the wall tool', () => {
    const plan = mountDragPlan('wall')
    plan.changeTool('draw-wall')
    fireAtClient('pointerdown', START, mouse(MIDDLE, true))

    for (const point of [
      { x: 1000, y: 1000 },
      { x: 3000, y: 1000 },
    ]) {
      plan.fire('pointerdown', point, SECOND)
      plan.fire('pointerup', point, { ...SECOND, held: false })
    }

    expect(plan.dispatchedTypes()).toEqual([])
  })
})

describe('a new press of the pointer of a pan whose release was lost', () => {
  it('starts a new pan from the new point, with no jump', () => {
    const { plan, dragged } = mountPanning(MIDDLE)

    fireAtClient('pointerdown', STRAY, mouse(MIDDLE, true))
    expect(viewOf(plan)).toEqual(dragged)

    fireAtClient('pointermove', FURTHER, mouse(MIDDLE, true))
    expect(viewOf(plan)).toEqual(panned(dragged, STRAY, FURTHER))
  })

  it('ends the old pan, so that a primary drag moves the wall end and not the view', () => {
    const { plan, dragged } = mountPanning(MIDDLE)
    const moved = { x: WALL_END.x, y: 1000 }
    const primary = { pointerType: 'mouse', pointerId: MOUSE_POINTER_ID }

    plan.fire('pointerdown', WALL_END, { ...primary, held: true })
    plan.fire('pointermove', moved, { ...primary, held: true })
    plan.fire('pointerup', moved, { ...primary, held: false })

    expect(viewOf(plan)).toEqual(dragged)
    expect(plan.wallEnd()).toEqual(moved)
  })
})
