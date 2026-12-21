import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cancelPointer, loseCapture, mountDragPlan, readoutText } from './plan-drag-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const ON_THE_WALL = { x: 4000, y: 0 }
const ONE_METER_NORTH = { x: 4000, y: 1000 }
// At the fixed zoom of 0.08 pixels to the millimeter, 25 mm is 2 px and 100 mm is 8 px.
const TWO_PX_MM = 25
const EIGHT_PX_MM = 100
const FINGER = { pointerType: 'touch', pointerId: 1, held: true }
const OTHER_FINGER = { pointerType: 'touch', pointerId: 2, held: true }
const INTERRUPTIONS: ReadonlyArray<readonly [string, () => void]> = [
  ['a pointer cancel', cancelPointer],
  ['a lost pointer capture', loseCapture],
]

describe('a drag of the body of the selected wall', () => {
  it.each(INTERRUPTIONS)(
    'ends on %s with no command, no readout, and the wall in place',
    (_name, interrupt) => {
      const plan = mountDragPlan('wall')
      plan.pressDown(ON_THE_WALL)
      plan.dragTo(ONE_METER_NORTH)

      interrupt()
      plan.release(ONE_METER_NORTH)

      expect(plan.dispatchedTypes()).toEqual([])
      expect(readoutText()).toBeNull()
      expect(plan.project().floors[0]?.walls[0]?.start.y).toBe(0)
    },
  )

  it('moves nothing for a mouse release 2 px from the press', () => {
    const plan = mountDragPlan('wall')
    const release = { x: ON_THE_WALL.x, y: TWO_PX_MM }

    plan.pressDown(ON_THE_WALL)
    plan.dragTo(release)
    plan.release(release)

    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('moves nothing for a touch release 8 px from the press', () => {
    const plan = mountDragPlan('wall')
    const release = { x: ON_THE_WALL.x, y: EIGHT_PX_MM }

    plan.fire('pointerdown', ON_THE_WALL, FINGER)
    plan.fire('pointermove', release, FINGER)
    plan.fire('pointerup', release, { ...FINGER, held: false })

    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('ignores a second finger, and the first finger finishes the drag', () => {
    const plan = mountDragPlan('wall')
    const elsewhere = { x: 5000, y: 4000 }
    plan.fire('pointerdown', ON_THE_WALL, FINGER)
    plan.fire('pointermove', ONE_METER_NORTH, FINGER)

    plan.fire('pointerdown', elsewhere, OTHER_FINGER)
    plan.fire('pointermove', { x: 5500, y: 4000 }, OTHER_FINGER)
    plan.fire('pointerup', { x: 5500, y: 4000 }, { ...OTHER_FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual([])

    plan.fire('pointerup', ONE_METER_NORTH, { ...FINGER, held: false })
    expect(plan.dispatchedTypes()).toEqual(['elements/translate'])
    expect(plan.project().floors[0]?.walls[0]?.start.y).toBe(ONE_METER_NORTH.y)
  })
})
