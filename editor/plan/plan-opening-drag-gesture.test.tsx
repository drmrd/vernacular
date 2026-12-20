import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canvasOfPlan } from '../elements/roof/roof-tool-plan-test-support'
import {
  DOOR_CENTER,
  DOOR_WIDTH_MM,
  loseCapture,
  mountDragPlan,
  readoutText,
} from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const RIGHT_JAMB = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / 2, y: 0 }
const WIDER_BY_150 = { x: RIGHT_JAMB.x + 150, y: 0 }
const SLID_ONE_METER = { x: DOOR_CENTER.x + 1000, y: 0 }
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

describe('a drag of the selected door that the browser interrupts', () => {
  it.each(INTERRUPTIONS)('ends on %s with no command and the door in place', (_name, interrupt) => {
    const plan = mountDragPlan('opening')
    plan.pressDown(DOOR_CENTER)
    plan.dragTo(SLID_ONE_METER)

    interrupt()
    plan.release(SLID_ONE_METER)

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.door().position).toBe(DOOR_CENTER.x)
  })

  it.each(INTERRUPTIONS)(
    'ends a jamb drag on %s with no command and no readout',
    (_name, interrupt) => {
      const plan = mountDragPlan('opening')
      plan.pressDown(RIGHT_JAMB)
      plan.dragTo(WIDER_BY_150)

      interrupt()
      plan.release(WIDER_BY_150)

      expect(plan.dispatchedTypes()).toEqual([])
      expect(readoutText()).toBeNull()
      expect(plan.door().width).toBe(DOOR_WIDTH_MM)
    },
  )
})

describe('the travel before a drag of the selected door starts', () => {
  it.each([
    ['moves', DOOR_CENTER],
    ['resizes', RIGHT_JAMB],
  ])('%s nothing for a mouse release 2 px from the press', (_name, grab) => {
    const plan = mountDragPlan('opening')
    const release = { x: grab.x + TWO_PX_MM, y: 0 }

    plan.pressDown(grab)
    plan.dragTo(release)
    plan.release(release)

    expect(plan.dispatchedTypes()).toEqual([])
  })

  it.each([
    ['moves', DOOR_CENTER],
    ['resizes', RIGHT_JAMB],
  ])('%s nothing for a touch release 8 px from the press', (_name, grab) => {
    const plan = mountDragPlan('opening')
    const release = { x: grab.x + EIGHT_PX_MM, y: 0 }

    plan.fire('pointerdown', grab, FINGER)
    plan.fire('pointermove', release, FINGER)
    plan.fire('pointerup', release, { ...FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual([])
  })
})

describe('a second finger during a drag of the selected door', () => {
  it('neither moves the door nor ends the drag, and the first finger finishes it', () => {
    const plan = mountDragPlan('opening')
    const elsewhere = { x: 4000, y: 3000 }
    plan.fire('pointerdown', DOOR_CENTER, FINGER)
    plan.fire('pointermove', SLID_ONE_METER, FINGER)

    plan.fire('pointerdown', elsewhere, OTHER_FINGER)
    plan.fire('pointermove', { x: 4500, y: 3000 }, OTHER_FINGER)
    plan.fire('pointerup', { x: 4500, y: 3000 }, { ...OTHER_FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual([])

    plan.fire('pointerup', SLID_ONE_METER, { ...FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual(['floor/move-opening'])
    expect(plan.door().position).toBe(DOOR_CENTER.x + 1000)
  })
})
